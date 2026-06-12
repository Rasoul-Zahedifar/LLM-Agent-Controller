// frontend/src/components/layout/DeltaLearningPath/components/QuizSection.jsx
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import useFetchJson from "../../../../hooks/useFetchJson";
import fetchInstance from "../../../../api/fetchInstance";
import MathHtml from "../../../common/MathHtml";
import { typesetMathInElement } from "../../../../utils/mathJaxDom";
import { API_BASE_URL } from "../../../../constants/api.constants";
import { STORAGE_KEYS } from "../../../../constants/storage.constants";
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

const shuffleInPlace = (arr) => {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
};

/** Prefer middle third so AI slots feel "between" other items, not the very first screen. */
const pickMiddleAiIndices = (n, maxSlots) => {
  if (n < 2 || maxSlots <= 0) return [];
  const slots = Math.min(maxSlots, Math.max(1, Math.floor(n / 2)));
  if (n <= 3) {
    const mid = Math.floor(n / 2);
    return Array.from(new Set([mid])).slice(0, slots);
  }
  const lo = Math.max(1, Math.floor(n / 3));
  const hi = Math.min(n - 2, Math.ceil((2 * n) / 3));
  const pool = [];
  for (let i = lo; i <= hi; i += 1) pool.push(i);
  shuffleInPlace(pool);
  return pool.slice(0, slots);
};

const getAdaptiveAiCap = (questionCount) => {
  const n = Math.max(0, Number(questionCount) || 0);
  if (n <= 4) return 2;
  if (n <= 5) return 2;
  if (n <= 7) return 3;
  if (n <= 8) return 4;
  return Math.floor(n / 2);
};

const seedHasImage = (q) => /<img\b/i.test(String(q?.question || ""));

const mapRowToQuestion = (row) => ({
  id: row.id,
  question: row.question,
  options: row.options,
  correct_option: row.correctOptionIndex,
  solution: row.solution || "",
  time_limit_seconds: row.timeLimitSeconds,
  aiGenerated: Boolean(row.aiGenerated),
});

async function rebuildQuestionsFromSummary(questionResults, bank, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const out = [];
  for (const row of questionResults) {
    if (Array.isArray(row.options) && row.options.length >= 2) {
      out.push(mapRowToQuestion(row));
      continue;
    }
    const b = bank.find((x) => String(x.id) === String(row.id));
    if (b) {
      out.push({ ...b });
      continue;
    }
    if (String(row.id).startsWith("aiq_") && token) {
      try {
        const r = await fetch(`${API_BASE_URL}/api/journey/ai-quiz/item/${encodeURIComponent(row.id)}`, {
          headers,
        });
        if (r.ok) {
          const j = await r.json();
          if (j?.question?.options?.length) {
            out.push({ ...j.question, aiGenerated: true });
            continue;
          }
        }
      } catch {
        /* noop */
      }
    }
    out.push({
      id: row.id,
      question: row.question || `<p>${String(row.questionText || "").replace(/</g, "")}</p>`,
      options: ["(Review unavailable)", "—", "—", "—"],
      correct_option: 0,
      solution: row.solution || "",
      aiGenerated: Boolean(row.aiGenerated),
    });
  }
  return out;
}

/** One AI slot: try accepted pool, then generate. Used in parallel while the user works earlier questions. */
async function fetchAiSlotReplacement(lessonId, seed, token) {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  let replacement = null;
  try {
    const pickRes = await fetch(
      `${API_BASE_URL}/api/journey/ai-quiz/pick?lesson_slug=${encodeURIComponent(lessonId)}`,
      { headers },
    );
    if (pickRes.ok) {
      const pj = await pickRes.json();
      if (pj?.question?.options?.length) replacement = pj.question;
    }
  } catch {
    /* noop */
  }

  if (!replacement) {
    try {
      const genRes = await fetch(`${API_BASE_URL}/api/journey/ai-quiz/generate`, {
        method: "POST",
        headers,
        body: JSON.stringify({ lessonSlug: lessonId, seedQuestion: seed }),
      });
      if (genRes.ok) {
        const gj = await genRes.json();
        if (gj?.question?.options?.length) replacement = gj.question;
      }
    } catch {
      /* noop */
    }
  }

  return replacement;
}

/** Explicit "prefer not to answer" — not a real option index (options are 0..n-1). */
const ANSWER_SKIP = -1;
const MIN_ADAPTIVE_QUESTIONS = 4;
const MAX_ADAPTIVE_QUESTIONS = 8;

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
  const quizData = useFetchJson(`${API_BASE_URL}/api/education/quiz`);
  const quizSectionData = useMemo(() => {
    return quizData?.sections?.find((item) => item?.course === lessonId) || null;
  }, [quizData, lessonId]);

  const bankProblems = useMemo(() => quizSectionData?.problems ?? [], [quizSectionData]);

  const [quizQuestions, setQuizQuestions] = useState([]);
  const [preparingQuiz, setPreparingQuiz] = useState(false);

  const restoreSig = useMemo(() => {
    const pr = initialCompletedSummary?.questionResults;
    if (!Array.isArray(pr) || !pr.length) return "";
    return `${pr.length}:${pr.map((r) => `${r.id}`).join(",")}`;
  }, [initialCompletedSummary]);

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
  const [aiRatedIds, setAiRatedIds] = useState({});
  const [aiRatingDrafts, setAiRatingDrafts] = useState({});

  const checkedCount = useMemo(() => {
    let c = 0;
    for (const q of quizQuestions) {
      if (checkedMap[q.id]) c += 1;
    }
    return c;
  }, [checkedMap, quizQuestions]);

  const correctCheckedCount = useMemo(() => {
    let c = 0;
    for (const q of quizQuestions) {
      if (!checkedMap[q.id]) continue;
      const sel = answers[q.id];
      if (sel === ANSWER_SKIP) continue;
      if (timeExpiredMap[q.id]) continue;
      if (sel === q.correct_option) c += 1;
    }
    return c;
  }, [answers, checkedMap, timeExpiredMap, quizQuestions]);

  const shouldContinueAdaptive = useCallback(
    (count, correct) => {
      const totalCap = Math.min(MAX_ADAPTIVE_QUESTIONS, quizQuestions.length);
      if (count < MIN_ADAPTIVE_QUESTIONS) return true;
      if (count >= totalCap) return false;
      const rate = count > 0 ? correct / count : 0;
      if (rate >= 0.8) return count < totalCap;
      if (rate >= 0.6) return count < Math.min(totalCap, 7);
      return count < Math.min(totalCap, 6);
    },
    [quizQuestions.length],
  );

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
  const quizQuestionsRef = useRef(quizQuestions);
  const quizCardRef = useRef(null);
  quizQuestionsRef.current = quizQuestions;

  const serializeFeedbackMap = useCallback((map) => {
    if (!map || typeof map !== "object") return {};
    const out = {};
    for (const [k, v] of Object.entries(map)) {
      if (v == null) continue;
      out[String(k)] = v;
    }
    return out;
  }, []);

  const serializeAiQuizRatings = useCallback((ratings) => {
    if (!ratings || typeof ratings !== "object") return {};
    const allowedIds = new Set(quizQuestionsRef.current.map((q) => String(q.id)));
    const out = {};
    Object.entries(ratings).forEach(([qid, value]) => {
      const sid = String(qid || "").trim();
      const rv = Number(value);
      if (!sid || !allowedIds.has(sid) || !Number.isFinite(rv)) return;
      const safe = Math.max(1, Math.min(5, Math.round(rv)));
      out[sid] = safe;
    });
    return out;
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

  /** Layout: clear finished/summary state before persist effect runs with a new `lessonId`. */
  useLayoutEffect(() => {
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
    setQuizQuestions([]);
    setAiRatedIds({});
    setAiRatingDrafts({});
    timingRef.current = { starts: {}, commits: {} };
    expiryHandledRef.current = {};
  }, [lessonId, resetKey]);

  useLayoutEffect(() => {
    if (quizData === null) return;

    if (!bankProblems.length) {
      setQuizQuestions([]);
      setPreparingQuiz(false);
      return;
    }

    if (
      !restoreSig &&
      !initialCompletedSummary &&
      quizQuestionsRef.current.length > 0 &&
      (quizFinished || summary)
    ) {
      return;
    }

    let cancelled = false;

    const runRestore = async () => {
      const token = getAuthToken();
      const pr = initialCompletedSummary?.questionResults || [];
      try {
        const rebuilt = await rebuildQuestionsFromSummary(pr, bankProblems, token);
        if (cancelled) return;
        setQuizQuestions(rebuilt);
      } catch {
        if (!cancelled) {
          const fb = [...bankProblems];
          shuffleInPlace(fb);
          setQuizQuestions(fb);
        }
      } finally {
        if (!cancelled) setPreparingQuiz(false);
      }
    };

    if (restoreSig) {
      setPreparingQuiz(true);
      void runRestore();
      return () => {
        cancelled = true;
      };
    }

    const token = getAuthToken();
    const list = shuffleInPlace([...bankProblems]).slice(0, MAX_ADAPTIVE_QUESTIONS).map((q) => ({ ...q }));
    const nextList = list;

    const aiTargets = [];
    if (token) {
      const aiCap = getAdaptiveAiCap(nextList.length);
      const aiSlots = Math.max(0, aiCap);
      for (const i of pickMiddleAiIndices(nextList.length, aiSlots)) {
        const seed = nextList[i];
        if (!seed || seedHasImage(seed)) continue;
        aiTargets.push({ index: i, seedId: seed.id, seed: { ...seed } });
      }
    }

    setQuizQuestions(nextList);
    setPreparingQuiz(false);

    for (const t of aiTargets) {
      void (async () => {
        const replacement = await fetchAiSlotReplacement(lessonId, t.seed, token);
        if (cancelled) return;
        setQuizQuestions((prev) => {
          const cur = prev[t.index];
          if (!cur || String(cur.id) !== String(t.seedId)) return prev;
          if (answersRef.current[t.seedId] !== undefined) return prev;
          if (checkedMapRef.current[t.seedId]) return prev;
          if (!replacement?.options?.length) return prev;
          const tl = replacement.time_limit_seconds ?? t.seed.time_limit_seconds;
          return prev.map((q, idx) =>
            idx === t.index
              ? {
                  ...replacement,
                  id: replacement.id,
                  aiGenerated: true,
                  time_limit_seconds:
                    tl != null && Number(tl) > 0 ? Number(tl) : t.seed.time_limit_seconds,
                }
              : q,
          );
        });
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [
    quizData,
    bankProblems,
    lessonId,
    resetKey,
    restoreSig,
    initialCompletedSummary,
    quizFinished,
    summary,
  ]);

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
    const rawAiRatings = s.aiQuizRatings && typeof s.aiQuizRatings === "object" ? s.aiQuizRatings : {};
    const nextAiRatings = {};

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
      const restoredRating = Number(rawAiRatings[String(qid)]);
      if (Number.isFinite(restoredRating)) {
        nextAiRatings[qid] = Math.max(1, Math.min(5, Math.round(restoredRating)));
      }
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
    setAiRatedIds(nextAiRatings);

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

  }, [lessonId, resetKey, initialCompletedSummary, quizQuestions, quizSectionData]);

  const visibleQuestionCount = quizFinished && summary?.total ? Math.max(1, Math.min(summary.total, quizQuestions.length)) : quizQuestions.length;
  const visibleQuestions = quizQuestions.slice(0, visibleQuestionCount);
  const currentQuestion = visibleQuestions[currentIndex] || null;
  const currentQuestionId = currentQuestion?.id;
  const fallbackTimeLimit = Number(quizSectionData?.default_time_limit_seconds) || 90;
  const currentQuestionTimeLimit = Number(currentQuestion?.time_limit_seconds) || fallbackTimeLimit;
  const currentSelected = currentQuestionId !== undefined ? answers[currentQuestionId] : undefined;
  const currentChecked = currentQuestionId !== undefined ? Boolean(checkedMap[currentQuestionId]) : false;
  const currentTimeExpired = currentQuestionId !== undefined ? Boolean(timeExpiredMap[currentQuestionId]) : false;

  useLayoutEffect(() => {
    const el = quizCardRef.current;
    if (!el || !currentQuestion) return undefined;
    let cancelled = false;
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (!cancelled && quizCardRef.current) {
          void typesetMathInElement(quizCardRef.current);
        }
      });
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [currentIndex, currentChecked, quizFinished, currentQuestion?.id]);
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
    if (!quizFinished) return;
    setCurrentIndex((prev) => Math.max(0, Math.min(prev, Math.max(0, visibleQuestionCount - 1))));
  }, [quizFinished, visibleQuestionCount]);

  const submitAiQuestionVote = useCallback(
    async (rating) => {
      const id = currentQuestion?.id;
      if (!currentQuestion?.aiGenerated || id === undefined || id === null) return;
      if (aiRatedIds[id]) return;
      const safeRating = Math.max(1, Math.min(5, Number(rating) || 0));
      if (!safeRating) return;
      setAiRatedIds((prev) => ({ ...prev, [id]: safeRating }));
      try {
        const token = getAuthToken();
        const headers = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;
        await fetch(`${API_BASE_URL}/api/journey/ai-quiz/${encodeURIComponent(String(id))}/rate`, {
          method: "POST",
          headers,
          body: JSON.stringify({ rating: safeRating }),
        });
      } catch {
        /* keep local rating state; server may be offline */
      }
    },
    [aiRatedIds, currentQuestion?.aiGenerated, currentQuestion?.id],
  );

  useEffect(() => {
    if (!quizFinished || !summary?.total) return;
    onQuizSessionPersist?.({
      lessonSlug: lessonId,
      score: summary.score,
      total: summary.total,
      percentage: summary.percentage,
      lastResult: summary,
      perQuestionFeedback: serializeFeedbackMap(feedbackMapRef.current),
      aiQuizRatings: serializeAiQuizRatings(aiRatedIds),
    });
  }, [
    aiRatedIds,
    lessonId,
    onQuizSessionPersist,
    quizFinished,
    serializeAiQuizRatings,
    serializeFeedbackMap,
    summary,
  ]);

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
    if (currentIndex >= visibleQuestions.length - 1) return;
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

  const buildSummary = (effectiveTotal = quizQuestions.length) => {
    const clampedTotal = Math.max(0, Math.min(Number(effectiveTotal) || 0, quizQuestions.length));
    const scopedQuestions = quizQuestions.slice(0, clampedTotal);
    const questionResults = scopedQuestions.map((q, idx) => {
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
        options: q.options,
        timeLimitSeconds: q.time_limit_seconds,
        aiGenerated: Boolean(q.aiGenerated),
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
    const bankOnly = (questionResults || []).filter((item) => !String(item.id).startsWith("aiq_"));
    const answersToSave = bankOnly.map((item) => ({
      course_slug: lessonId,
      question_id: typeof item.id === "number" ? item.id : parseInt(String(item.id), 10),
      user_answer: item.isSkipped ? -2 : item.selectedOptionIndex !== undefined ? item.selectedOptionIndex : -1,
      correct_answer: item.correctOptionIndex,
      score: item.isCorrect ? 5 : 0,
    })).filter((row) => Number.isFinite(row.question_id));

    if (!answersToSave.length) return;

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
    const effectiveTotal = Math.max(checkedCount, currentIndex + 1);
    const result = buildSummary(effectiveTotal);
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
        aiQuizRatings: serializeAiQuizRatings(aiRatedIds),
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

  if (preparingQuiz) {
    return (
      <div className="dlp-qz-root">
        <div className="dlp-qz-card dlp-qz-card--message">Preparing adaptive quiz…</div>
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
  const reviewTotal = summary?.total || Math.max(checkedCount, currentIndex + 1, 1);
  const reachedAdaptiveEndNow =
    !quizFinished &&
    currentChecked &&
    (currentIndex === quizQuestions.length - 1 || !shouldContinueAdaptive(checkedCount, correctCheckedCount));
  const progressPercent = quizFinished
    ? Math.max(6, Math.min(100, Math.round(((currentIndex + 1) / Math.max(1, reviewTotal)) * 100)))
    : reachedAdaptiveEndNow
      ? 100
    : Math.max(
        6,
        Math.min(
          94,
          Math.round(
            ((Math.max(checkedCount, currentIndex) + 1) / Math.max(1, Math.min(MAX_ADAPTIVE_QUESTIONS, quizQuestions.length))) * 100,
          ),
        ),
      );

  return (
    <div className={`dlp-qz-root${isMobile ? " dlp-qz-root--narrow" : ""}`}>
      <div ref={quizCardRef} className={`dlp-qz-card${isMobile ? " dlp-qz-card--narrow" : ""}`}>
        <div className="dlp-qz-session-head">
          <strong className="dlp-qz-session-title">Adaptive Quiz Session</strong>
          <span className="dlp-qz-session-badge">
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
          <div className="dlp-qz-progress-block" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent}>
            <div className="dlp-qz-progress-head">
              <span className="dlp-qz-progress-label">Your progress</span>
              <span className="dlp-qz-progress-value">{progressPercent}%</span>
            </div>
            <div className="dlp-qz-progress-track">
              <span className="dlp-qz-progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
          <div className="dlp-qz-question-chip">
            Question {currentIndex + 1}
            {currentQuestion?.aiGenerated ? (
              <span className="dlp-qz-ai-chip" title="This item was generated or pooled from AI variants for extra practice.">
                AI-generated
              </span>
            ) : null}
          </div>
          <MathHtml
            className="quiz-question-html q-title"
            html={currentQuestion?.question || ""}
            typesetDeps={[currentIndex, currentChecked, quizFinished]}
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
                <MathHtml
                  tag="span"
                  className="dlp-qz-option-text"
                  html={option}
                  typesetDeps={[currentIndex, currentChecked, quizFinished]}
                />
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
              {currentIndex < visibleQuestions.length - 1 ? (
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

            {currentChecked &&
            !quizFinished &&
            (currentIndex === quizQuestions.length - 1 || !shouldContinueAdaptive(checkedCount, correctCheckedCount)) ? (
              <button type="button" className="dlp-qz-nav-btn dlp-qz-nav-btn--finish" onClick={handleFinishQuiz}>
                Finish Quiz
              </button>
            ) : null}

            {(currentChecked || quizFinished) &&
            currentIndex < visibleQuestions.length - 1 &&
            (quizFinished || shouldContinueAdaptive(checkedCount, correctCheckedCount)) ? (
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

            {currentQuestion?.aiGenerated && currentQuestionId !== undefined ? (
              <div
                style={{
                  marginTop: 14,
                  paddingTop: 12,
                  borderTop: "1px solid rgba(15,23,42,0.12)",
                }}
              >
                <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 700, color: "#334155" }}>
                  Was this AI-generated question clear and fair?
                </p>
                {aiRatedIds[currentQuestionId] ? (
                  <p style={{ margin: 0, fontSize: 12, color: "#475569" }}>
                    Thanks — your feedback improves the question pool. Your rating: {aiRatedIds[currentQuestionId]}/5
                    {" "}
                    {"★".repeat(aiRatedIds[currentQuestionId])}
                  </p>
                ) : (
                  <div className="question-ai-rating">
                    <div className="question-ai-rating-pick" data-selected-rating={String(aiRatingDrafts[currentQuestionId] || 0)}>
                      <div className="question-ai-stars question-ai-stars--graphic">
                        {[1, 2, 3, 4, 5].map((star) => {
                          const draft = aiRatingDrafts[currentQuestionId] || 0;
                          return (
                            <button
                              key={star}
                              type="button"
                              className={`question-ai-star-icon-btn${star <= draft ? " question-ai-star-icon-btn--active" : ""}`}
                              onClick={() =>
                                setAiRatingDrafts((prev) => ({
                                  ...prev,
                                  [currentQuestionId]: star,
                                }))
                              }
                              aria-label={`Choose ${star} star${star > 1 ? "s" : ""}`}
                            >
                              <span aria-hidden>★</span>
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        className="dlp-orch1-btn dlp-orch1-btn--primary question-ai-submit-btn"
                        onClick={() => {
                          const draft = aiRatingDrafts[currentQuestionId] || 0;
                          if (!draft) return;
                          void submitAiQuestionVote(draft);
                        }}
                        disabled={!aiRatingDrafts[currentQuestionId]}
                      >
                        Submit rating
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

      </div>
    </div>
  );
}
