// frontend/src/components/layout/DeltaLearningPath/components/QuizSection.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useFetchJson from "../../../../hooks/useFetchJson";
import fetchInstance from "../../../../api/fetchInstance";
import { API_BASE_URL, STORAGE_KEYS } from "../../../../constants/constants";
import {
  getClientLocaleTimezone,
  normalizePerQuestionFeedback,
  normalizeStreamText,
  parseJsonObjectFromLlm,
  readStreamResponseText,
  toPlainSnippet,
} from "../utils/journeyLlm";
import "../style/JourneyLessonOrchestrator.css";
const JOURNEY_ACTION_EVENT = "journey:action";

const isMathJaxAlreadyProvided = () =>
  Boolean(
    document.getElementById("MathJax-script") ||
      document.getElementById("mathjax-script") ||
      window.MathJax?.typesetPromise
  );

const ensureMathJax = () => {
  if (isMathJaxAlreadyProvided()) {
    return;
  }
  if (!window.MathJax) {
    window.MathJax = {
      tex: {
        inlineMath: [["$", "$"], ["\\(", "\\)"]],
        displayMath: [["$$", "$$"], ["\\[", "\\]"]],
      },
      options: {
        skipHtmlTags: ["script", "noscript", "style", "textarea", "pre", "code"],
      },
    };
  }
  if (!document.getElementById("mathjax-script")) {
    const script = document.createElement("script");
    script.id = "mathjax-script";
    script.async = true;
    script.src = "https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js";
    document.head.appendChild(script);
  }
};

const typesetMath = () => {
  if (window.MathJax && window.MathJax.typesetPromise) {
    window.MathJax.typesetPromise();
  }
};

const useResponsive = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth <= 700);
    };

    checkScreenSize();
    window.addEventListener("resize", checkScreenSize);
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  return { isMobile };
};

const getAuthToken = () =>
  localStorage.getItem(STORAGE_KEYS.TOKEN) ||
  localStorage.getItem("token") ||
  localStorage.getItem("access_token") ||
  localStorage.getItem("admin_token") ||
  "";

/** Explicit "prefer not to answer" — not a real option index (options are 0..n-1). */
const ANSWER_SKIP = -1;

const stripHtml = (input = "") =>
  String(input)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const toDisplayTime = (secondsInput) => {
  const total = Math.max(0, Number(secondsInput) || 0);
  const mm = Math.floor(total / 60);
  const ss = total % 60;
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
};

const seenQuestionsStorageKey = (lessonId) => `dlp_seen_questions_${lessonId}`;

function clearSeenQuestionsCache(lessonId) {
  if (!lessonId) return;
  try {
    localStorage.removeItem(seenQuestionsStorageKey(lessonId));
  } catch {
    /* noop */
  }
}

export default function QuizSection({
  lessonId,
  onQuizComplete,
  resetKey,
  enableSmartFeedback = true,
  /** When set and quiz is finished (post-report review), shown in the nav row between Previous and Next. */
  onReportReviewExit,
  /** Same shape as internal `buildSummary()` — restores finished state after DB reload (no second onQuizComplete). */
  initialCompletedSummary = null,
  /** Persist full attempt to `/api/journey/quiz-attempt` (debounced after feedback streams in). */
  onQuizSessionPersist = null,
}) {
  const { isMobile } = useResponsive();
  const quizData = useFetchJson("/content/quiz.json");
  const quizSectionData = useMemo(() => {
    return quizData?.sections?.find((item) => item?.course === lessonId) || null;
  }, [quizData, lessonId]);

  /** Same order as content file — each new run starts from Q1 with no "seen" reshuffle. */
  const quizQuestions = useMemo(() => quizSectionData?.problems ?? [], [quizSectionData]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [checkedMap, setCheckedMap] = useState({});
  const [feedbackMap, setFeedbackMap] = useState({});
  const [feedbackLoadingMap, setFeedbackLoadingMap] = useState({});
  const [feedbackErrorMap, setFeedbackErrorMap] = useState({});
  const [submitNotice, setSubmitNotice] = useState("");
  const [summary, setSummary] = useState(null);
  const [quizFinished, setQuizFinished] = useState(false);
  const [hasNotified, setHasNotified] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [timeExpiredMap, setTimeExpiredMap] = useState({});

  /** Per-question wall-clock seconds until submit/timeout (for end-of-quiz coaching). */
  const timingRef = useRef({ starts: {}, commits: {} });
  /** Prevents double timeout side-effects for the same question id. */
  const expiryHandledRef = useRef({});
  /** Dedupes applying the same DB-backed summary when parent re-renders with a new object reference. */
  const lastSeedSigRef = useRef(null);
  const latePersistTimeoutRef = useRef(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const checkedMapRef = useRef(checkedMap);
  checkedMapRef.current = checkedMap;
  const feedbackMapRef = useRef(feedbackMap);
  feedbackMapRef.current = feedbackMap;

  const serializeFeedbackMap = useCallback((map) => {
    if (!map || typeof map !== "object") return {};
    const out = {};
    for (const [k, v] of Object.entries(map)) {
      if (v == null) continue;
      out[String(k)] = v;
    }
    return out;
  }, []);

  useEffect(() => {
    ensureMathJax();
  }, []);

  useEffect(
    () => () => {
      if (latePersistTimeoutRef.current) {
        window.clearTimeout(latePersistTimeoutRef.current);
        latePersistTimeoutRef.current = null;
      }
    },
    [],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      typesetMath();
    }, 100);
    return () => clearTimeout(timer);
  }, [currentIndex, quizQuestions, answers, checkedMap, feedbackMap, summary, quizFinished]);

  useEffect(() => {
    clearSeenQuestionsCache(lessonId);
    lastSeedSigRef.current = null;
    if (latePersistTimeoutRef.current) {
      window.clearTimeout(latePersistTimeoutRef.current);
      latePersistTimeoutRef.current = null;
    }
    setCurrentIndex(0);
    setAnswers({});
    setCheckedMap({});
    setFeedbackMap({});
    setFeedbackLoadingMap({});
    setFeedbackErrorMap({});
    setSubmitNotice("");
    setSummary(null);
    setQuizFinished(false);
    setHasNotified(false);
    setTimeExpiredMap({});
    timingRef.current = { starts: {}, commits: {} };
    expiryHandledRef.current = {};
  }, [lessonId, resetKey]);

  useEffect(() => {
    if (!initialCompletedSummary || quizQuestions.length === 0) return;
    const s = initialCompletedSummary;
    const pr = s.questionResults || [];
    const seedSig = `${resetKey}|${s.score ?? ""}/${s.total ?? ""}|${pr
      .map((r) => `${r.id}:${r.selectedOptionIndex ?? ""}:${r.isCorrect ? 1 : 0}:${r.isTimedOut ? 1 : 0}`)
      .join(";")}`;
    if (lastSeedSigRef.current === seedSig) return;
    lastSeedSigRef.current = seedSig;
    setSummary(s);
    setQuizFinished(true);
    setHasNotified(true);

    const nextAnswers = {};
    const nextChecked = {};
    const nextExpired = {};
    const defLim = Math.max(1, Number(quizSectionData?.default_time_limit_seconds) || 90);
    const commits = {};
    const expiryHandled = {};

    for (const row of pr) {
      if (row?.id === undefined || row?.id === null) continue;
      const qid = row.id;
      if (typeof row.selectedOptionIndex === "number") {
        nextAnswers[qid] = row.selectedOptionIndex;
      }
      if (row.isAnswered || row.isTimedOut || row.isSkipped) {
        nextChecked[qid] = true;
      }
      if (row.isTimedOut) {
        nextExpired[qid] = true;
        expiryHandled[qid] = true;
      }

      const qq = quizQuestions.find((q) => q.id === qid || String(q.id) === String(qid));
      const lim = qq ? Math.max(1, Number(qq.time_limit_seconds) || defLim) : defLim;
      if (typeof row.timeToAnswerSeconds === "number") {
        commits[qid] = row.timeToAnswerSeconds;
      } else if (row.isTimedOut) {
        commits[qid] = lim;
      } else if (row.isAnswered || row.isSkipped) {
        commits[qid] = 0;
      }
    }

    timingRef.current = { starts: {}, commits };
    expiryHandledRef.current = expiryHandled;

    setAnswers(nextAnswers);
    setCheckedMap(nextChecked);
    setTimeExpiredMap(nextExpired);

    const rawFb = s.perQuestionFeedback;
    if (rawFb && typeof rawFb === "object") {
      const nextFb = {};
      for (const [k, v] of Object.entries(rawFb)) {
        const id = Number(k);
        nextFb[Number.isFinite(id) ? id : k] = v;
      }
      setFeedbackMap(nextFb);
    }

    const firstQ = quizQuestions[0];
    if (firstQ && nextChecked[firstQ.id]) {
      const lim0 = Math.max(1, Number(firstQ.time_limit_seconds) || defLim);
      const ce0 = commits[firstQ.id];
      setRemainingSeconds(ce0 != null ? Math.max(0, lim0 - ce0) : 0);
    }

  }, [lessonId, resetKey, initialCompletedSummary, quizQuestions.length, quizSectionData]);

  const currentQuestion = quizQuestions[currentIndex] || null;
  const currentQuestionId = currentQuestion?.id;
  const fallbackTimeLimit = Number(quizSectionData?.default_time_limit_seconds) || 90;
  const currentQuestionTimeLimit = Number(currentQuestion?.time_limit_seconds) || fallbackTimeLimit;
  const currentSelected = currentQuestionId !== undefined ? answers[currentQuestionId] : undefined;
  const currentChecked = currentQuestionId !== undefined ? Boolean(checkedMap[currentQuestionId]) : false;
  const currentTimeExpired = currentQuestionId !== undefined ? Boolean(timeExpiredMap[currentQuestionId]) : false;
  const currentIsSkip = currentSelected === ANSWER_SKIP;
  const currentIsCorrect =
    currentQuestion && currentSelected !== undefined && !currentIsSkip
      ? currentSelected === currentQuestion.correct_option && !currentTimeExpired
      : false;
  const emitJourneyAction = useCallback(
    (action, meta = {}) => {
      if (typeof window === "undefined") return;
      window.dispatchEvent(
        new CustomEvent(JOURNEY_ACTION_EVENT, {
          detail: {
            action,
            meta: {
              lessonId,
              questionIndex: currentIndex + 1,
              questionId: currentQuestion?.id ?? null,
              ...meta,
            },
          },
        }),
      );
    },
    [currentIndex, currentQuestion?.id, lessonId],
  );

  useEffect(() => {
    if (!currentQuestion || quizFinished) return;
    if (checkedMap[currentQuestion.id]) return;
    if (!timingRef.current.starts[currentQuestion.id]) {
      timingRef.current.starts[currentQuestion.id] = Date.now();
    }
  }, [currentIndex, currentQuestion, quizFinished, checkedMap]);

  const requestPerQuestionFeedback = useCallback(
    async (question, selectedOptionIndex, { isCorrect, isTimedOut }) => {
      if (!enableSmartFeedback || !question) return;

      const questionId = question.id;
      setFeedbackLoadingMap((prev) => ({ ...prev, [questionId]: true }));
      setFeedbackErrorMap((prev) => ({ ...prev, [questionId]: "" }));

      try {
        const token = getAuthToken();
        const headers = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;

        const hasPick = typeof selectedOptionIndex === "number" && selectedOptionIndex >= 0;
        const selectedOptionText = hasPick ? question.options?.[selectedOptionIndex] ?? "No answer" : "No selection";
        const correctOptionText = question.options?.[question.correct_option] ?? "Not available";
        const optionsText = (question.options || [])
          .map((opt, idx) => `${String.fromCharCode(65 + idx)}. ${stripHtml(opt)}`)
          .join(" | ");

        const officialSolutionPlain = toPlainSnippet(question.solution || "", 2000);

        const outcomeLabel = isTimedOut ? "timeout" : isCorrect ? "correct" : "incorrect";
        const isCleanCorrect = isCorrect && !isTimedOut;

        const sharedContext = [
          `Lesson id: ${lessonId}. Question id: ${question.id}.`,
          `Question: ${stripHtml(question.question || "")}`,
          `Options: ${optionsText}`,
          isTimedOut
            ? "The timer expired before the student submitted a final answer."
            : hasPick
              ? `Student chose: ${String.fromCharCode(65 + selectedOptionIndex)} — ${stripHtml(String(selectedOptionText))}`
              : "Student did not record a choice (incomplete).",
          `Correct option: ${String.fromCharCode(65 + Number(question.correct_option))} — ${stripHtml(correctOptionText)}.`,
          `Graded outcome: ${outcomeLabel}.`,
          "",
          "Reference excerpt (stay faithful; never contradict it):",
          officialSolutionPlain || "(No excerpt — use stem + correct option only.)",
        ];

        const prompt = isCleanCorrect
          ? [
              "You are an encouraging engineering tutor (control systems, feedback, dynamics, stability).",
              "The student answered CORRECTLY on time. Tone: warm, specific praise — not generic.",
              ...sharedContext,
              "",
              "Return ONE JSON object only (no markdown, no code fences). Schema:",
              '{"headline":"","wrongReason":"","solutionTakeaway":"","nextFocus":""}',
              "Rules for this CORRECT outcome:",
              "- headline: max ~14 words; celebratory and tied to the concept they got right (not 'good job' only).",
              "- wrongReason: MUST be exactly empty string \"\".",
              "- solutionTakeaway: exactly ONE short sentence that reinforces why the correct choice matches the idea (from excerpt or stem). No homework, no 'next', no 'later', no 'before the next question'.",
              "- nextFocus: MUST be exactly empty string \"\" — do NOT suggest future tasks, study plans, or what to do next.",
              "- Max ~40 words total across all strings.",
            ].join("\n")
          : [
              "You are a rigorous engineering tutor (control systems, feedback, dynamics, stability).",
              "The student was incorrect or timed out. Be kind but concrete — no filler, no vague 'study more'. Tie advice to this question's concepts and options.",
              ...sharedContext,
              "",
              "Return ONE JSON object only (no markdown, no code fences). Schema:",
              '{"headline":"","wrongReason":"","solutionTakeaway":"","nextFocus":""}',
              "Rules for this INCORRECT or TIMEOUT outcome:",
              "- headline: max ~12 words; neutral-supportive, specific to the mistake or timeout.",
              "- wrongReason: 1–2 tight sentences naming the real misconception or what was missed (use options/stem; no blame).",
              "- solutionTakeaway: 1–2 very short sentences — the key correct idea from the excerpt or correct option; no paste of full solution.",
              "- nextFocus: ONE concrete action tied to this item (e.g. re-read one definition, relate two terms, sanity-check units) — specific, not generic slogans.",
              "- Max ~90 words total. Plain text only inside JSON strings.",
            ].join("\n");

        const { locale, timezone } = getClientLocaleTimezone();

        const response = await fetch(`${API_BASE_URL}/api/chat`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            query: prompt,
            history: [],
            current_page: "/learning",
            page_data: {
              page: "quiz",
              data: {
                journey_scope: "delta-learning",
                lesson: { id: lessonId, section: "quiz", stage: "question-review-json" },
                question: {
                  id: question.id,
                  text: stripHtml(question.question || ""),
                  options: question.options || [],
                  selectedOptionIndex: hasPick ? selectedOptionIndex : null,
                  correctOptionIndex: question.correct_option,
                  isCorrect,
                  isTimedOut,
                },
              },
            },
            client_context: {
              route: { pathname: "/learning" },
              request_source: "journey-question-review",
              request_origin_page: "/learning",
              locale,
              timezone,
            },
            request_context: { source: "journey-question-review", origin_page: "/learning" },
          }),
        });

        if (!response.ok || !response.body) {
          throw new Error("question-feedback-failed");
        }

        const rawText = await readStreamResponseText(response);
        const cleaned = normalizeStreamText(rawText);
        if (!cleaned) {
          throw new Error("question-feedback-empty");
        }

        const parsed = parseJsonObjectFromLlm(cleaned);
        let normalized = normalizePerQuestionFeedback(parsed);
        if (normalized && isCleanCorrect) {
          normalized = {
            headline: normalized.headline,
            wrongReason: "",
            solutionTakeaway: normalized.solutionTakeaway,
            nextFocus: "",
          };
        }
        if (normalized) {
          setFeedbackMap((prev) => ({ ...prev, [questionId]: { kind: "structured", value: normalized } }));
        } else {
          setFeedbackMap((prev) => ({ ...prev, [questionId]: { kind: "text", value: cleaned } }));
        }
      } catch {
        setFeedbackErrorMap((prev) => ({
          ...prev,
          [questionId]: "AI coaching is unavailable. Compare your pick with the correct option above.",
        }));
      } finally {
        setFeedbackLoadingMap((prev) => ({ ...prev, [questionId]: false }));
      }
    },
    [enableSmartFeedback, lessonId],
  );

  const finalizeQuestionTimeout = useCallback(
    (question) => {
      if (!question || quizFinished) return;
      const qid = question.id;
      if (checkedMapRef.current[qid]) return;
      if (expiryHandledRef.current[qid]) return;
      expiryHandledRef.current[qid] = true;

      const start = timingRef.current.starts[qid] || Date.now();
      timingRef.current.commits[qid] = Math.max(0, Math.round((Date.now() - start) / 1000));

      setCheckedMap((prev) => ({ ...prev, [qid]: true }));
      setTimeExpiredMap((prev) => ({ ...prev, [qid]: true }));
      setFeedbackErrorMap((prev) => ({ ...prev, [qid]: "" }));
      setSubmitNotice("Time is up. This question was marked incorrect.");
      if (enableSmartFeedback) {
        const sel = answersRef.current[qid];
        requestPerQuestionFeedback(question, sel, { isCorrect: false, isTimedOut: true });
      } else {
        setFeedbackMap((prev) => ({
          ...prev,
          [qid]: {
            kind: "text",
            value: "Time is up. This question is counted as incorrect due to timeout.",
          },
        }));
      }
    },
    [enableSmartFeedback, quizFinished, requestPerQuestionFeedback],
  );

  /**
   * Countdown follows wall clock from first visit to each question (`timingRef.starts[id]`).
   * Navigating away does not pause time; returning shows remaining time, not a full reset.
   */
  useEffect(() => {
    if (!currentQuestion || quizFinished || currentChecked) return undefined;

    const qid = currentQuestion.id;
    const limit = Math.max(1, Number(currentQuestionTimeLimit) || 90);

    const ensureStart = () => {
      if (!timingRef.current.starts[qid]) {
        timingRef.current.starts[qid] = Date.now();
      }
      return timingRef.current.starts[qid];
    };

    const remainingFromWallClock = () => {
      ensureStart();
      const elapsed = Math.max(0, Math.floor((Date.now() - timingRef.current.starts[qid]) / 1000));
      return Math.max(0, limit - elapsed);
    };

    let cancelled = false;
    let timerId = null;

    const tick = () => {
      if (cancelled) return;
      const rem = remainingFromWallClock();
      setRemainingSeconds(rem);
      if (rem > 0) return;
      cancelled = true;
      if (timerId !== null) clearInterval(timerId);
      finalizeQuestionTimeout(currentQuestion);
    };

    const initial = remainingFromWallClock();
    setRemainingSeconds(initial);
    if (initial <= 0) {
      finalizeQuestionTimeout(currentQuestion);
      return undefined;
    }

    timerId = window.setInterval(tick, 1000);
    return () => {
      cancelled = true;
      if (timerId !== null) clearInterval(timerId);
    };
  }, [currentChecked, currentQuestion, currentQuestionTimeLimit, finalizeQuestionTimeout, quizFinished]);

  const handleSelectOption = (index) => {
    if (!currentQuestion || currentChecked || quizFinished) return;
    setSubmitNotice("");
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: index }));
  };

  /** Record timing, mark checked, fire feedback — used by Check and by Skip (skip = incorrect, no extra click). */
  const submitQuestionResolution = (selectedValue) => {
    if (!currentQuestion || quizFinished) return;
    if (checkedMap[currentQuestion.id]) return;

    setSubmitNotice("");
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: selectedValue }));

    const start = timingRef.current.starts[currentQuestion.id] || Date.now();
    timingRef.current.commits[currentQuestion.id] = Math.max(0, Math.round((Date.now() - start) / 1000));

    setCheckedMap((prev) => ({ ...prev, [currentQuestion.id]: true }));

    const isSkip = selectedValue === ANSWER_SKIP;
    const isCorrect = !isSkip && selectedValue === currentQuestion.correct_option;
    if (enableSmartFeedback) {
      requestPerQuestionFeedback(currentQuestion, isSkip ? -1 : selectedValue, { isCorrect, isTimedOut: false });
    } else {
      setFeedbackErrorMap((prev) => ({ ...prev, [currentQuestion.id]: "" }));
      setFeedbackMap((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          kind: "text",
          value: isSkip
            ? "You skipped this item — it counts as incorrect. Compare with the correct option when you are ready."
            : isCorrect
              ? "Good choice. Keep this reasoning pattern for the next question."
              : "Compare your choice with the correct option above.",
        },
      }));
    }
  };

  const handleSelectSkip = () => {
    if (!currentQuestion || currentChecked || quizFinished) return;
    emitJourneyAction("quiz.skip");
    submitQuestionResolution(ANSWER_SKIP);
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion || quizFinished) return;
    if (currentChecked) return;

    if (currentSelected === undefined) {
      setSubmitNotice("Choose an option first.");
      return;
    }

    emitJourneyAction("quiz.check_answer");
    submitQuestionResolution(currentSelected);
  };

  const goToNextQuestion = () => {
    if (currentIndex >= quizQuestions.length - 1) return;
    emitJourneyAction("quiz.next_question");
    setSubmitNotice("");
    setCurrentIndex((prev) => prev + 1);
  };

  const goToPreviousQuestion = () => {
    if (currentIndex <= 0) return;
    emitJourneyAction("quiz.previous_question");
    setSubmitNotice("");
    setCurrentIndex((prev) => prev - 1);
  };

  const buildSummary = () => {
    const questionResults = quizQuestions.map((q, idx) => {
      const selectedOptionIndex = answers[q.id];
      const isSkipped = selectedOptionIndex === ANSWER_SKIP;
      const isAnswered = selectedOptionIndex !== undefined;
      const isTimedOut = Boolean(timeExpiredMap[q.id]);
      const isCorrect =
        !isSkipped && isAnswered && selectedOptionIndex === q.correct_option && !isTimedOut;
      const selectedOptionText = isSkipped
        ? "Prefer not to answer"
        : isAnswered
          ? q.options?.[selectedOptionIndex] ?? null
          : null;
      const correctOptionText = q.options?.[q.correct_option] ?? null;

      return {
        id: q.id,
        order: idx + 1,
        isAnswered,
        isCorrect,
        selectedOptionIndex,
        selectedOptionText,
        correctOptionIndex: q.correct_option,
        correctOptionText,
        question: q.question,
        questionText: stripHtml(q.question || `Question ${idx + 1}`),
        solution: q.solution,
        isTimedOut,
        isSkipped,
        timeToAnswerSeconds:
          typeof timingRef.current.commits[q.id] === "number" ? timingRef.current.commits[q.id] : null,
      };
    });

    const total = questionResults.length;
    const correctCount = questionResults.filter((item) => item.isCorrect).length;
    const wrongQuestions = questionResults.filter((item) => item.isAnswered && !item.isCorrect);
    const unansweredQuestions = questionResults.filter((item) => !item.isAnswered);

    return {
      score: correctCount,
      total,
      percentage: total > 0 ? (correctCount / total) * 100 : 0,
      correctCount,
      wrongCount: wrongQuestions.length,
      unansweredCount: unansweredQuestions.length,
      wrongQuestions,
      unansweredQuestions,
      questionResults,
    };
  };

  const saveAnswersToDatabase = async (questionResults) => {
    const answersToSave = questionResults.map((item) => ({
      course_slug: lessonId,
      question_id: item.id,
      user_answer: item.isSkipped ? -2 : item.selectedOptionIndex !== undefined ? item.selectedOptionIndex : -1,
      correct_answer: item.correctOptionIndex,
      score: item.isCorrect ? 5 : 0,
    }));

    try {
      await fetchInstance("/api/grade/save-answers", "POST", { answers: answersToSave });
    } catch (error) {
      console.error("Failed to save quiz answers:", error);
    }
  };

  const handleFinishQuiz = async () => {
    if (quizFinished) return;

    if (!quizQuestions.length) {
      setSubmitNotice("No quiz is available for this lesson yet.");
      return;
    }

    setSubmitNotice("");
    emitJourneyAction("quiz.finish");
    const result = buildSummary();
    setSummary(result);
    setQuizFinished(true);

    if (!hasNotified && onQuizComplete) {
      setHasNotified(true);
      onQuizComplete(lessonId, result.score, result.total, {
        ...result,
        perQuestionFeedback: serializeFeedbackMap(feedbackMapRef.current),
      });
    }

    const persistOnce = () => {
      onQuizSessionPersist?.({
        lessonSlug: lessonId,
        score: result.score,
        total: result.total,
        percentage: result.percentage,
        lastResult: result,
        perQuestionFeedback: serializeFeedbackMap(feedbackMapRef.current),
      });
    };
    queueMicrotask(persistOnce);
    if (latePersistTimeoutRef.current) window.clearTimeout(latePersistTimeoutRef.current);
    latePersistTimeoutRef.current = window.setTimeout(() => {
      persistOnce();
      latePersistTimeoutRef.current = null;
    }, 2000);

    await saveAnswersToDatabase(result.questionResults || []);
  };

  if (quizData === null) {
    return (
      <div className="dlp-qz-root">
        <div className="dlp-qz-card dlp-qz-card--message">Loading quiz…</div>
      </div>
    );
  }

  if (!quizQuestions.length) {
    return (
      <div className="dlp-qz-root">
        <div className="dlp-qz-card dlp-qz-card--message">No quiz is available for this lesson yet.</div>
      </div>
    );
  }

  const currentFeedbackEntry = currentQuestionId !== undefined ? feedbackMap[currentQuestionId] : null;
  const currentFeedbackLoading = currentQuestionId !== undefined ? feedbackLoadingMap[currentQuestionId] : false;
  const currentFeedbackError = currentQuestionId !== undefined ? feedbackErrorMap[currentQuestionId] : "";

  /** Answered questions: freeze display to remaining time at submit/timeout (wall clock must not keep ticking in UI). */
  const limitForTimer = Math.max(1, Number(currentQuestionTimeLimit) || 90);
  const committedElapsed =
    currentQuestionId !== undefined && typeof timingRef.current.commits[currentQuestionId] === "number"
      ? timingRef.current.commits[currentQuestionId]
      : null;
  const timerDisplaySeconds = currentChecked
    ? committedElapsed !== null
      ? Math.max(0, limitForTimer - committedElapsed)
      : 0
    : remainingSeconds;

  return (
    <div className={`dlp-qz-root${isMobile ? " dlp-qz-root--narrow" : ""}`}>
      <div className={`dlp-qz-card${isMobile ? " dlp-qz-card--narrow" : ""}`}>
        <div
          style={{
            marginBottom: 16,
            padding: "10px 12px",
            borderRadius: 12,
            border: "1px solid rgba(79,70,229,0.2)",
            background: "linear-gradient(135deg, rgba(79,70,229,0.08), rgba(37,99,235,0.06))",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
          }}
        >
          <strong style={{ fontSize: 15, color: "#3730a3" }}>Adaptive Quiz Session</strong>
          <span
            style={{
              fontSize: 12,
              color: "#475569",
              background: "rgba(255,255,255,0.75)",
              border: "1px solid rgba(79,70,229,0.18)",
              borderRadius: 999,
              padding: "4px 10px",
            }}
          >
            {summary ? `Score: ${summary.score}/${summary.total}` : "Questions adapt to your answers"}
          </span>
        </div>
        <div
          style={{
            marginBottom: 12,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 10px",
            borderRadius: 999,
            border: "1px solid rgba(245,158,11,0.32)",
            background: "rgba(251,191,36,0.12)",
            color: "#92400e",
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <span>Time left</span>
          <span>{toDisplayTime(timerDisplaySeconds)}</span>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              marginBottom: 8,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "4px 10px",
              borderRadius: 999,
              border: "1px solid rgba(79,70,229,0.22)",
              background: "rgba(79,70,229,0.08)",
              color: "#3730a3",
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            Question {currentIndex + 1} of {quizQuestions.length}
          </div>
          <div
            className="quiz-question-html q-title"
            dangerouslySetInnerHTML={{ __html: currentQuestion?.question || "" }}
          />
        </div>

        <div className={`dlp-qz-options-grid${isMobile ? " dlp-qz-options-grid--1col" : ""}`}>
          {(currentQuestion?.options || []).map((option, idx) => {
            const isSelected = currentSelected === idx;
            const isCorrectOption = currentChecked && idx === currentQuestion.correct_option;
            const isWrongSelected = currentChecked && isSelected && idx !== currentQuestion.correct_option;

            return (
              <button
                key={`${currentQuestion.id}-opt-${idx}`}
                type="button"
                className="dlp-qz-option"
                onClick={() => handleSelectOption(idx)}
                disabled={currentChecked || quizFinished}
                data-selected={isSelected ? "1" : undefined}
                data-result={
                  currentChecked
                    ? isCorrectOption
                      ? "correct"
                      : isWrongSelected
                        ? "wrong"
                        : undefined
                    : undefined
                }
              >
                <strong className="dlp-qz-option-letter">{String.fromCharCode(65 + idx)}.</strong>
                <span className="dlp-qz-option-text">{option}</span>
                {isCorrectOption ? <span className="dlp-qz-option-badge dlp-qz-option-badge--ok">[Correct]</span> : null}
                {isWrongSelected ? (
                  <span className="dlp-qz-option-badge dlp-qz-option-badge--bad">[Incorrect]</span>
                ) : null}
              </button>
            );
          })}
        </div>

        {submitNotice ? <p style={{ marginTop: 12, color: "#b91c1c" }}>{submitNotice}</p> : null}

        {quizFinished && typeof onReportReviewExit === "function" ? (
          <div className="dlp-qz-nav dlp-qz-nav--report-review">
            <div className="dlp-qz-nav-col dlp-qz-nav-col--start">
              <button
                type="button"
                className="dlp-qz-nav-btn dlp-qz-nav-btn--secondary"
                onClick={goToPreviousQuestion}
                disabled={currentIndex === 0}
              >
                Previous
              </button>
            </div>
            <div className="dlp-qz-nav-col dlp-qz-nav-col--center">
              <button type="button" className="dlp-qz-nav-btn dlp-qz-nav-btn--report-back" onClick={onReportReviewExit}>
                ← Back to report summary
              </button>
            </div>
            <div className="dlp-qz-nav-col dlp-qz-nav-col--end">
              {currentIndex < quizQuestions.length - 1 ? (
                <button type="button" className="dlp-qz-nav-btn dlp-qz-nav-btn--next" onClick={goToNextQuestion}>
                  Next Question
                </button>
              ) : (
                <span className="dlp-qz-nav-spacer" aria-hidden="true" />
              )}
            </div>
          </div>
        ) : (
          <div className="dlp-qz-nav">
            <button
              type="button"
              className="dlp-qz-nav-btn dlp-qz-nav-btn--secondary"
              onClick={goToPreviousQuestion}
              disabled={currentIndex === 0}
            >
              Previous
            </button>

            {!currentChecked ? (
              <div className="dlp-qz-nav-cta">
                <button
                  type="button"
                  className="dlp-qz-nav-btn dlp-qz-nav-btn--primary"
                  onClick={handleCheckAnswer}
                  disabled={quizFinished}
                >
                  Check Answer
                </button>
                <button
                  type="button"
                  className="dlp-qz-nav-btn dlp-qz-nav-btn--skip"
                  onClick={handleSelectSkip}
                  disabled={currentChecked || quizFinished}
                  title="Skip counts as incorrect — no need to press Check"
                >
                  Skip
                </button>
              </div>
            ) : null}

            {currentChecked && !quizFinished && currentIndex === quizQuestions.length - 1 ? (
              <button type="button" className="dlp-qz-nav-btn dlp-qz-nav-btn--finish" onClick={handleFinishQuiz}>
                Finish Quiz
              </button>
            ) : null}

            {(currentChecked || quizFinished) && currentIndex < quizQuestions.length - 1 ? (
              <button type="button" className="dlp-qz-nav-btn dlp-qz-nav-btn--next" onClick={goToNextQuestion}>
                Next Question
              </button>
            ) : null}
          </div>
        )}

        {currentChecked ? (
          <div
            style={{
              marginTop: 16,
              padding: 14,
              borderRadius: 10,
              border: "1px solid rgba(33,37,41,0.14)",
              background: currentIsCorrect ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)",
              boxShadow: "0 8px 20px rgba(2, 6, 23, 0.06)",
            }}
          >
            <h4 style={{ margin: "0 0 8px", fontSize: 16 }}>
              {currentIsCorrect ? "Quick check-in" : "What happened & what to do"}
            </h4>
            <p
              className={`dlp-qz-result-line dlp-qz-result-line--your${currentIsCorrect ? " dlp-qz-result-line--your-ok" : " dlp-qz-result-line--your-bad"}`}
            >
              <strong>Your answer:</strong>{" "}
              {currentIsSkip
                ? "Prefer not to answer (skipped)"
                : currentQuestion?.options?.[currentSelected] ?? "No answer"}
            </p>
            {currentTimeExpired ? (
              <p style={{ margin: "0 0 8px", color: "#b45309", fontWeight: 700 }}>
                Result status: Timed out (counted as incorrect)
              </p>
            ) : null}
            <p className="dlp-qz-result-line dlp-qz-result-line--correct-key">
              <strong>Correct answer:</strong> {currentQuestion?.options?.[currentQuestion.correct_option] ?? "Not available"}
            </p>

            {currentFeedbackLoading ? (
              <div className="dlp-qz-ai-wait" role="status" aria-live="polite">
                <span className="dlp-qz-ai-wait-dot" />
                <span className="dlp-qz-ai-wait-text">Just a moment</span>
              </div>
            ) : null}
            {!currentFeedbackLoading && currentFeedbackError ? (
              <p style={{ margin: "0 0 10px", color: "#b91c1c" }}>{currentFeedbackError}</p>
            ) : null}
            {!currentFeedbackLoading && currentFeedbackEntry?.kind === "structured" ? (
              <div className="dlp-qz-ai-fb">
                {currentFeedbackEntry.value.headline ? (
                  <p className="dlp-qz-ai-fb-headline">{currentFeedbackEntry.value.headline}</p>
                ) : null}
                {currentFeedbackEntry.value.wrongReason ? (
                  <p className="dlp-qz-ai-fb-line">
                    <span className="dlp-qz-ai-fb-k">What went wrong</span>
                    {currentFeedbackEntry.value.wrongReason}
                  </p>
                ) : null}
                {currentFeedbackEntry.value.solutionTakeaway ? (
                  <p className="dlp-qz-ai-fb-line">
                    <span className={currentIsCorrect ? "dlp-qz-ai-fb-k dlp-qz-ai-fb-k--pos" : "dlp-qz-ai-fb-k"}>
                      {currentIsCorrect ? "Why it fits" : "In short"}
                    </span>
                    {currentFeedbackEntry.value.solutionTakeaway}
                  </p>
                ) : null}
                {!currentIsCorrect && currentFeedbackEntry.value.nextFocus ? (
                  <p className="dlp-qz-ai-fb-line dlp-qz-ai-fb-next">
                    <span className="dlp-qz-ai-fb-k">Do this next</span>
                    {currentFeedbackEntry.value.nextFocus}
                  </p>
                ) : null}
              </div>
            ) : null}
            {!currentFeedbackLoading && currentFeedbackEntry?.kind === "text" ? (
              <p style={{ margin: "0 0 10px", whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{currentFeedbackEntry.value}</p>
            ) : null}
          </div>
        ) : null}

      </div>
    </div>
  );
}
