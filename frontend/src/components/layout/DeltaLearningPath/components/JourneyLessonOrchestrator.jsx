import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import VideoSection from "./VideoSection";
import NotesSection from "./NotesSection";
import QuizSection from "./QuizSection";
import { API_BASE_URL, STORAGE_KEYS } from "../../../../constants/constants";
import {
  getClientLocaleTimezone,
  normalizeAiQuizReport,
  normalizeStreamText,
  parseJsonObjectFromLlm,
  readStreamResponseText,
} from "../utils/journeyLlm";
import {
  REPORT_RESTORE_FLAG,
  REPORT_RESTORE_CONTEXT_KEY,
  REPORT_RESTORE_LESSON_KEY,
  REPORT_RESTORE_RETURN_URL_KEY,
  REPORT_SNAPSHOT_PREFIX,
  getFlashcardDeckPath,
  summarizeQuizTimingStats,
  withReportReturnQuery,
} from "../config/lessonStudyLinks";
import "./../style/JourneyLessonOrchestrator.css";

const STAGES = {
  VIDEO: "video",
  NOTES: "notes",
  EXAMPLES: "examples",
  QUIZ: "quiz",
  REPORT: "report",
};

const STAGE_TO_SECTION = {
  [STAGES.VIDEO]: "video",
  [STAGES.NOTES]: "notes",
  [STAGES.EXAMPLES]: "qb",
  [STAGES.QUIZ]: "quiz",
  [STAGES.REPORT]: "quiz",
};

const EXAMPLE_BANK = [
  {
    title: "Question 1 - Step Response Insight",
    prompt: "For a stable first-order loop under unit-step input, what trend should the output follow?",
    answer:
      "The output rises smoothly toward the final value without sustained oscillation. The error decreases as time progresses.",
  },
  {
    title: "Question 2 - Disturbance Rejection",
    prompt: "How does closed-loop behavior differ from open-loop when a disturbance enters plant input?",
    answer:
      "Closed-loop compensates disturbance through feedback and reduces output deviation, while open-loop typically keeps larger residual error.",
  },
  {
    title: "Question 3 - Feedback Trade-off",
    prompt: "Why can feedback reduce tracking error but still require careful measurement design?",
    answer:
      "Feedback improves correction of tracking error, but noisy measurements can be propagated into control action, so filtering/tuning is needed.",
  },
];
const JOURNEY_ACTION_EVENT = "journey:action";

function toPlainText(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Offline fallback — same compact shape as AI report. */
function buildShortQuizReport(result, percentage) {
  const wrongItems = Array.isArray(result?.wrongQuestions) ? result.wrongQuestions.slice(0, 3) : [];
  const bullets = wrongItems.map((item) => {
    const q = toPlainText(item?.questionText || item?.question || "Topic");
    const c = toPlainText(item?.correctOptionText || "correct idea");
    return `${q}: focus on ${c}.`;
  });

  if (percentage >= 99.9) {
    return {
      heading: "Outstanding run",
      body: "You nailed this checkpoint. That level of accuracy usually means the core ideas are clicking.",
      bullets: [],
      timingNote: "",
    };
  }

  if (percentage >= 70) {
    return {
      heading: "Solid — chapter passed",
      body: "You cleared the bar. A quick pass over anything you missed will make the next chapter feel lighter.",
      bullets: bullets.length ? bullets : [],
      timingNote: "",
    };
  }

  return {
    heading: "Not quite there yet — and that's OK",
    body: "Plenty of strong learners need a second pass on this material. We'll walk it again together and you can come back stronger on the next attempt.",
    bullets: bullets.length ? bullets : ["Revisit the lesson video, then the worked examples, then retry the quiz."],
    timingNote: "",
  };
}

function clearReportSnapshot(lessonId) {
  try {
    sessionStorage.removeItem(`${REPORT_SNAPSHOT_PREFIX}${lessonId}`);
    sessionStorage.removeItem(REPORT_RESTORE_FLAG);
    sessionStorage.removeItem(REPORT_RESTORE_LESSON_KEY);
    sessionStorage.removeItem(REPORT_RESTORE_CONTEXT_KEY);
    sessionStorage.removeItem(REPORT_RESTORE_RETURN_URL_KEY);
  } catch {
    /* noop */
  }
}

function getAuthToken() {
  return (
    localStorage.getItem(STORAGE_KEYS.TOKEN) ||
    localStorage.getItem("token") ||
    localStorage.getItem("access_token") ||
    localStorage.getItem("admin_token") ||
    ""
  );
}

export default function JourneyLessonOrchestrator({
  lessonId,
  videoURL,
  voiceGender,
  shouldPauseVideo,
  quizResetBase = 0,
  onVideoTimeUpdate,
  onQuizComplete,
  persistJourneyQuizFull,
  persistJourneyQuizAi,
  onJourneyQuizRetryPersist,
  onMoveToNextLesson,
  onStageSectionChange,
  requestedSubPart,
  onSubPartChanged,
  onQuizLockChange,
  /** When set (e.g. from journey progress), allows opening Report from sidebar after remount. */
  progressQuizSummary = null,
}) {
  const [stage, setStage] = useState(STAGES.VIDEO);
  const [showTextFallback, setShowTextFallback] = useState(false);
  const [revealedExampleCount, setRevealedExampleCount] = useState(1);
  const [currentExampleIndex, setCurrentExampleIndex] = useState(0);
  const [attemptSeed, setAttemptSeed] = useState(0);
  const [lastScore, setLastScore] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [aiQuizReport, setAiQuizReport] = useState(null);
  const [aiQuizReportLoading, setAiQuizReportLoading] = useState(false);
  const navigate = useNavigate();
  /** Keeps finished QuizSection mounted for review until retry / next chapter / remount path without DB summary. */
  const [preserveCompletedQuiz, setPreserveCompletedQuiz] = useState(false);
  /** True after finishing a quiz this mount — avoids re-seeding QuizSection from `lastResult` while it already holds summary. */
  const [completedQuizThisSession, setCompletedQuizThisSession] = useState(false);
  const [reportQuizReviewOpen, setReportQuizReviewOpen] = useState(false);
  const [quizRestartModalOpen, setQuizRestartModalOpen] = useState(false);
  const [quizFirstStartModalOpen, setQuizFirstStartModalOpen] = useState(false);
  const notesBelowVideoRef = useRef(null);
  const [notesScrollNonce, setNotesScrollNonce] = useState(0);

  const subPartToStage = useMemo(
    () => ({
      video: STAGES.VIDEO,
      examples: STAGES.EXAMPLES,
      quiz: STAGES.QUIZ,
      report: STAGES.REPORT,
    }),
    [],
  );

  const emitJourneyAction = useCallback(
    (action, meta = {}) => {
      if (typeof window === "undefined") return;
      window.dispatchEvent(
        new CustomEvent(JOURNEY_ACTION_EVENT, {
          detail: { action, meta: { lessonId, stage, ...meta } },
        }),
      );
    },
    [lessonId, stage],
  );

  const updateStage = (nextStage) => {
    setStage(nextStage);
    onStageSectionChange?.(STAGE_TO_SECTION[nextStage] || "video");
    if (nextStage === STAGES.VIDEO || nextStage === STAGES.NOTES) onSubPartChanged?.("video");
    if (nextStage === STAGES.EXAMPLES) onSubPartChanged?.("examples");
    if (nextStage === STAGES.QUIZ) onSubPartChanged?.("quiz");
    if (nextStage === STAGES.REPORT) onSubPartChanged?.("report");
  };

  useEffect(() => {
    setQuizRestartModalOpen(false);
    setQuizFirstStartModalOpen(false);
    setReportQuizReviewOpen(false);
    setPreserveCompletedQuiz(false);
    setCompletedQuizThisSession(false);
    setLastScore(null);
    setLastResult(null);
    setAiQuizReport(null);
    setAiQuizReportLoading(false);
    setAttemptSeed(0);
    setShowTextFallback(false);
    setRevealedExampleCount(1);
    setCurrentExampleIndex(0);
    setStage(STAGES.VIDEO);
    onStageSectionChange?.(STAGE_TO_SECTION[STAGES.VIDEO]);
    // Intentionally only on lesson change; parent callback identities can change each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  const hasPersistedQuizAttempt = Boolean(
    progressQuizSummary &&
      !progressQuizSummary.retryPending &&
      typeof progressQuizSummary.total === "number" &&
      progressQuizSummary.total > 0,
  );
  const hasAnyQuizAttemptForLesson = Boolean(lastScore || hasPersistedQuizAttempt);

  useEffect(() => {
    if (!requestedSubPart) return;

    if (requestedSubPart === "quiz") {
      if (stage !== STAGES.QUIZ && lastScore) {
        setQuizRestartModalOpen(true);
        if (stage === STAGES.REPORT) onSubPartChanged?.("report");
        else if (stage === STAGES.EXAMPLES) onSubPartChanged?.("examples");
        else if (stage === STAGES.VIDEO || stage === STAGES.NOTES) onSubPartChanged?.("video");
        return;
      }
      if (stage !== STAGES.QUIZ && !hasAnyQuizAttemptForLesson) {
        setQuizFirstStartModalOpen(true);
        if (stage === STAGES.EXAMPLES) onSubPartChanged?.("examples");
        else if (stage === STAGES.VIDEO || stage === STAGES.NOTES) onSubPartChanged?.("video");
        return;
      }
      if (stage !== STAGES.QUIZ) updateStage(STAGES.QUIZ);
      return;
    }

    if (requestedSubPart === "report") {
      if (!lastScore) {
        const p = progressQuizSummary;
        if (p && !p.retryPending && typeof p.total === "number" && p.total > 0) {
          const pct = typeof p.percentage === "number" ? p.percentage : (p.score / p.total) * 100;
          setLastScore({ score: p.score, total: p.total, percentage: pct });
          setLastResult(p.lastResult ?? null);
          setAiQuizReport(p.aiQuizReport ?? null);
          const id = window.setTimeout(() => {
            updateStage(STAGES.REPORT);
          }, 0);
          return () => window.clearTimeout(id);
        }
        // Deep-link asked for report, but report payload is not hydrated yet.
        // Keep user on report stage (instead of jumping to quiz) and let data hydrate.
        if (stage !== STAGES.REPORT) updateStage(STAGES.REPORT);
        return;
      }
      if (stage !== STAGES.REPORT) updateStage(STAGES.REPORT);
      return;
    }

    const mapped = subPartToStage[requestedSubPart];
    if (!mapped) return;
    if (mapped !== stage) updateStage(mapped);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- updateStage closes over latest setters; listing it churns this effect.
  }, [requestedSubPart, stage, subPartToStage, lastScore, progressQuizSummary, onSubPartChanged, hasAnyQuizAttemptForLesson]);

  useEffect(() => {
    onQuizLockChange?.(stage === STAGES.QUIZ);
  }, [stage, onQuizLockChange]);

  const requestPersonalizedQuizReport = async ({ percentage, score, total, result }) => {
    setAiQuizReportLoading(true);
    setAiQuizReport(null);
    try {
      const token = getAuthToken();
      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const wrongItems = (result?.wrongQuestions || []).slice(0, 10).map((item) => ({
        order: item.order,
        question: String(item.questionText || item.question || ""),
        your_answer: item.selectedOptionText || "No answer",
        correct_answer: item.correctOptionText || "Not available",
      }));

      const timingStats = summarizeQuizTimingStats(result?.questionResults || []);

      const passedChapter = percentage >= 70;
      const nearPerfect = percentage >= 99.9;

      const prompt = [
        "You write a very SHORT post-quiz coach note for an undergraduate control-systems learner.",
        "English. Warm and human — not corporate. Easy to skim.",
        `Lesson: ${lessonId}. Score: ${score}/${total} (${Math.round(percentage)}%). Pass if ≥70%: ${passedChapter}. Near-perfect: ${nearPerfect}.`,
        `Answer-pacing stats (seconds until submit or timeout): ${JSON.stringify(timingStats)}`,
        `Wrong items (JSON, max 10): ${JSON.stringify(wrongItems)}`,
        "",
        "If fastWrongGuessesUnder8s is >0, gently suggest slowing down and reading stems carefully (wrong + very fast).",
        "If timedOutQuestions > 0, acknowledge time pressure in timingNote.",
        "If several wrongs with low avgSecondsOnWrongItems, mention rushing vs thinking — one line only.",
        "",
        "Return ONE JSON object only (no markdown). Schema:",
        '{"headline":"","body":"","bullets":[],"timingNote":""}',
        "Rules:",
        "- headline: one short line; score-aware (strong / decent / we will rebuild together). Encouraging if below pass.",
        "- body: max 2 short sentences — big picture only, no list inside this string.",
        "- bullets: max 3 strings; ONLY concrete advice tied to wrongItems. Use [] if no wrong answers.",
        "- timingNote: max one short sentence using pacing stats when it truly helps; else \"\".",
        "- Stay faithful to wrongItems; no invented facts.",
        "- Total under ~110 words across all fields.",
      ].join("\n");

      const { locale, timezone } = getClientLocaleTimezone();

      const res = await fetch(`${API_BASE_URL}/api/chat`, {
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
              lesson: { id: lessonId, section: "quiz", stage: "quiz-report-compact" },
              quiz: {
                score,
                total,
                percentage: Math.round(percentage),
                passedChapter,
                nearPerfect,
                wrongItems,
                questionResults: result?.questionResults || [],
                timingStats,
              },
            },
          },
          client_context: {
            route: { pathname: "/learning" },
            request_source: "journey-quiz-report",
            request_origin_page: "/learning",
            locale,
            timezone,
          },
          request_context: { source: "journey-quiz-report", origin_page: "/learning" },
        }),
      });

      if (!res.ok || !res.body) throw new Error("failed");
      const rawText = await readStreamResponseText(res);
      const cleaned = normalizeStreamText(rawText);
      if (!cleaned) throw new Error("empty-response");

      const parsed = parseJsonObjectFromLlm(cleaned);
      const normalized = normalizeAiQuizReport(parsed);
      if (!normalized) throw new Error("invalid-json");
      setAiQuizReport(normalized);
      persistJourneyQuizAi?.(lessonId, normalized);
    } catch {
      setAiQuizReport(null);
      persistJourneyQuizAi?.(lessonId, null);
    } finally {
      setAiQuizReportLoading(false);
    }
  };

  const handleQuizCompleteLocal = (completedLessonId, score, total, result) => {
    onQuizComplete?.(completedLessonId, score, total, result);
    const percentage = total > 0 ? (score / total) * 100 : 0;
    setReportQuizReviewOpen(false);
    setPreserveCompletedQuiz(true);
    setCompletedQuizThisSession(true);
    setLastScore({ score, total, percentage });
    setLastResult(result || null);
    requestPersonalizedQuizReport({ percentage, score, total, result });
    updateStage(STAGES.REPORT);
  };

  const goToRetryQuiz = async () => {
    emitJourneyAction("quiz.retry.confirmed");
    setQuizRestartModalOpen(false);
    setReportQuizReviewOpen(false);
    try {
      await onJourneyQuizRetryPersist?.(lessonId);
    } catch {
      /* still reset local quiz UI */
    }
    setPreserveCompletedQuiz(false);
    setCompletedQuizThisSession(false);
    setLastScore(null);
    setLastResult(null);
    setAiQuizReport(null);
    setAiQuizReportLoading(false);
    clearReportSnapshot(lessonId);
    setAttemptSeed((prev) => prev + 1);
    updateStage(STAGES.QUIZ);
  };

  /** Any path into a fresh quiz (examples Continue, report retry, etc.) — confirm if an existing report would be wiped. */
  const requestFreshQuizWithConfirm = useCallback(() => {
    if (!hasAnyQuizAttemptForLesson && stage !== STAGES.QUIZ) {
      emitJourneyAction("quiz.first-start.prompt.opened");
      setQuizFirstStartModalOpen(true);
      return;
    }
    if (lastScore && stage !== STAGES.QUIZ) {
      emitJourneyAction("quiz.restart.prompt.opened");
      setQuizRestartModalOpen(true);
      return;
    }
    emitJourneyAction("quiz.continue");
    updateStage(STAGES.QUIZ);
  }, [emitJourneyAction, hasAnyQuizAttemptForLesson, lastScore, stage]);

  const fallbackReport = useMemo(() => {
    if (!lastScore) return null;
    return buildShortQuizReport(lastResult, lastScore.percentage);
  }, [lastResult, lastScore]);

  const reportDisplay = useMemo(() => {
    if (!lastScore) return null;
    return aiQuizReport ?? fallbackReport;
  }, [aiQuizReport, fallbackReport, lastScore]);

  /** While AI report is loading, do not flash offline fallback copy in the coach area */
  const pendingAiCoach = Boolean(aiQuizReportLoading && !aiQuizReport);

  const quizHostActive = stage === STAGES.QUIZ || Boolean(preserveCompletedQuiz && lastScore);
  const quizUiVisible = stage === STAGES.QUIZ || (stage === STAGES.REPORT && reportQuizReviewOpen);

  const quizSeedSummary = useMemo(() => {
    if (completedQuizThisSession || !lastResult) return null;
    const fb = progressQuizSummary?.perQuestionFeedback;
    if (fb !== undefined && fb !== null && typeof fb === "object") {
      return { ...lastResult, perQuestionFeedback: fb };
    }
    return lastResult;
  }, [completedQuizThisSession, lastResult, progressQuizSummary?.perQuestionFeedback]);
  const examplesCatalogText = useMemo(
    () =>
      EXAMPLE_BANK.map((item, index) => {
        const i = index + 1;
        return `Question ${i} title: ${item.title}. Prompt: ${item.prompt}.`;
      }).join(" "),
    [],
  );

  const saveReportSnapshot = useCallback(() => {
    if (!lessonId || !lastScore) return;
    try {
      sessionStorage.setItem(
        `${REPORT_SNAPSHOT_PREFIX}${lessonId}`,
        JSON.stringify({
          lastScore,
          lastResult,
          aiQuizReport,
          savedAt: Date.now(),
        }),
      );
    } catch {
      /* noop */
    }
  }, [lessonId, lastScore, lastResult, aiQuizReport]);

  useEffect(() => {
    saveReportSnapshot();
  }, [saveReportSnapshot]);

  /** After reload or returning to the app: hydrate last attempt + coach report from journey DB (`quiz_scores`). */
  useEffect(() => {
    const p = progressQuizSummary;
    if (!p || p.retryPending) return;
    if (typeof p.total !== "number" || p.total <= 0) return;

    const pct = typeof p.percentage === "number" ? p.percentage : (p.score / p.total) * 100;
    const scoreObj = { score: p.score, total: p.total, percentage: pct };

    if (!lastScore) {
      setLastScore(scoreObj);
      setLastResult(p.lastResult ?? null);
      setAiQuizReport(p.aiQuizReport ?? null);
      setPreserveCompletedQuiz(Boolean(p.lastResult));
      setCompletedQuizThisSession(false);
      return;
    }
    if (p.aiQuizReport && !aiQuizReport) setAiQuizReport(p.aiQuizReport);
    if (p.lastResult && !lastResult) setLastResult(p.lastResult);
  }, [lessonId, progressQuizSummary, lastScore, lastResult, aiQuizReport]);

  useEffect(() => {
    if (stage !== STAGES.VIDEO || !showTextFallback || notesScrollNonce === 0) return;
    const id = window.requestAnimationFrame(() => {
      notesBelowVideoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [stage, showTextFallback, notesScrollNonce]);

  const leaveReportFor = useCallback(
    (fn) => {
      saveReportSnapshot();
      fn();
    },
    [saveReportSnapshot],
  );

  const leaveReportForNotesUnderVideo = () => {
    saveReportSnapshot();
    setShowTextFallback(true);
    setNotesScrollNonce((n) => n + 1);
    updateStage(STAGES.VIDEO);
  };

  const openFlashcardsForLesson = useCallback(() => {
    try {
      sessionStorage.setItem(REPORT_RESTORE_FLAG, "1");
      sessionStorage.setItem(REPORT_RESTORE_LESSON_KEY, lessonId);
      sessionStorage.setItem(
        REPORT_RESTORE_CONTEXT_KEY,
        JSON.stringify({ lessonId, stage: "report", ts: Date.now() }),
      );
      sessionStorage.setItem(
        REPORT_RESTORE_RETURN_URL_KEY,
        `/learning?restoreReport=1&lesson=${encodeURIComponent(lessonId)}`,
      );
    } catch {
      /* noop */
    }
    saveReportSnapshot();
    navigate(withReportReturnQuery(getFlashcardDeckPath(lessonId), lessonId));
  }, [navigate, saveReportSnapshot, lessonId]);

  return (
    <div className="dlp-orch1-wrap">
      {stage === STAGES.VIDEO ? (
        <div
          className="dlp-orch1-pane dlp-orch1-pane--video"
          data-journey-anchor="journey.video"
          data-journey-title="Lesson video"
        >
          <VideoSection
            videoURL={videoURL}
            onVideoTimeUpdate={onVideoTimeUpdate}
            shouldPause={shouldPauseVideo}
            modelPath={voiceGender === "female" ? "/models/female_avatar_num1.glb" : "/models/male_avatar_num1.glb"}
          />
          {showTextFallback ? (
            <div
              ref={notesBelowVideoRef}
              className="dlp-orch1-fallback dlp-orch1-fallback--notes-anchor"
              data-journey-anchor="journey.notes"
              data-journey-title="Lesson notes"
            >
              <NotesSection lessonId={lessonId} />
            </div>
          ) : null}
          <div
            className="dlp-orch1-actions dlp-orch1-actions--dock dlp-orch1-actions--video-fixed"
            role="toolbar"
            aria-label="Lesson navigation"
          >
            <button
              type="button"
              className="dlp-orch1-btn dlp-orch1-btn--ghost"
              onClick={() => {
                emitJourneyAction(showTextFallback ? "notes.hide" : "notes.show");
                setShowTextFallback((prev) => !prev);
              }}
            >
              {showTextFallback ? "Hide Text" : "Cannot watch now? Show Text"}
            </button>
            <button
              type="button"
              className="dlp-orch1-btn dlp-orch1-btn--primary"
              onClick={() => {
                emitJourneyAction("examples.continue");
                updateStage(STAGES.EXAMPLES);
              }}
            >
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {stage === STAGES.NOTES ? (
        <div className="dlp-orch1-pane" data-journey-anchor="journey.notes" data-journey-title="Lesson notes">
          <NotesSection lessonId={lessonId} />
          <div className="dlp-orch1-actions dlp-orch1-actions--dock">
            <button
              type="button"
              className="dlp-orch1-btn dlp-orch1-btn--ghost"
              onClick={() => {
                emitJourneyAction("video.back");
                updateStage(STAGES.VIDEO);
              }}
            >
              Back to video
            </button>
            <button
              type="button"
              className="dlp-orch1-btn dlp-orch1-btn--primary"
              onClick={() => {
                emitJourneyAction("examples.continue");
                updateStage(STAGES.EXAMPLES);
              }}
            >
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {stage === STAGES.EXAMPLES ? (
        <div
          className="dlp-orch1-pane dlp-orch1-pane--examples"
          data-journey-anchor="journey.examples"
          data-journey-title="Solved examples"
          data-journey-meta={examplesCatalogText}
        >
          <div className="dlp-orch1-example-surface dlp-orch1-example-surface--card">
            <section className="dlp-orch1-example-center">
              <p className="dlp-orch1-example-counter">
                Solved question {currentExampleIndex + 1} of {Math.max(1, revealedExampleCount)}
              </p>
              <div className="dlp-orch1-example-card-wrap">
                <button
                  type="button"
                  className="dlp-orch1-example-arrow dlp-orch1-example-arrow--left"
                  onClick={() => {
                    emitJourneyAction("examples.previous");
                    setCurrentExampleIndex((prev) => Math.max(0, prev - 1));
                  }}
                  disabled={currentExampleIndex <= 0}
                  aria-label="Previous solved question"
                >
                  &#8249;
                </button>
                <div className="question-card dlp-orch1-example-card">
                <h3>{EXAMPLE_BANK[currentExampleIndex]?.title}</h3>
                <div className="question-html">
                  <p>{EXAMPLE_BANK[currentExampleIndex]?.prompt}</p>
                </div>
                <details>
                  <summary>View Answer</summary>
                  <div className="answer-html">
                    <p>{EXAMPLE_BANK[currentExampleIndex]?.answer}</p>
                  </div>
                </details>
                </div>
                <button
                  type="button"
                  className="dlp-orch1-example-arrow dlp-orch1-example-arrow--right"
                  onClick={() => {
                    emitJourneyAction("examples.next");
                    setCurrentExampleIndex((prev) => Math.min(Math.max(0, revealedExampleCount - 1), prev + 1));
                  }}
                  disabled={currentExampleIndex >= Math.max(0, revealedExampleCount - 1)}
                  aria-label="Next solved question"
                >
                  &#8250;
                </button>
              </div>
            </section>
          </div>
          <div className="dlp-orch1-actions dlp-orch1-actions--dock">
            <button
              type="button"
              className="dlp-orch1-btn dlp-orch1-btn--ghost"
              onClick={() => {
                emitJourneyAction("video.back");
                updateStage(STAGES.VIDEO);
              }}
            >
              Back to Video
            </button>
            <button
              type="button"
              className="dlp-orch1-btn dlp-orch1-btn--ghost"
              onClick={() => {
                const nextCount = Math.min(revealedExampleCount + 1, EXAMPLE_BANK.length);
                emitJourneyAction("examples.add_question", { nextCount });
                setRevealedExampleCount(nextCount);
                if (nextCount > revealedExampleCount) setCurrentExampleIndex(nextCount - 1);
              }}
              disabled={revealedExampleCount >= EXAMPLE_BANK.length}
              style={revealedExampleCount >= EXAMPLE_BANK.length ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
            >
              Add Question
            </button>
            <button type="button" className="dlp-orch1-btn dlp-orch1-btn--primary" onClick={requestFreshQuizWithConfirm}>
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {stage === STAGES.REPORT && !reportQuizReviewOpen ? (
        <div
          className="dlp-orch1-pane dlp-orch1-remediation"
          data-journey-anchor="journey.report"
          data-journey-title="Quiz report"
        >
          <div className="dlp-orch1-remediation-card dlp-orch1-report-card">
            <header className="dlp-orch1-report-header">
              <h3 className="dlp-orch1-report-title">
                {pendingAiCoach ? "Quiz report" : reportDisplay?.heading || "Quiz report"}
              </h3>
              <p className="dlp-orch1-report-scoreline">
                Score {lastScore?.score ?? 0}/{lastScore?.total ?? 0} · {Math.round(lastScore?.percentage || 0)}%
              </p>
            </header>

            <section className="dlp-orch1-report-coach" aria-busy={aiQuizReportLoading}>
              {pendingAiCoach ? (
                <div className="dlp-orch1-report-wait" role="status" aria-live="polite">
                  <span className="dlp-qz-ai-wait-dot" aria-hidden />
                  <span className="dlp-qz-ai-wait-text">Just a moment</span>
                </div>
              ) : null}
              {!pendingAiCoach && reportDisplay?.body ? (
                <p className="dlp-orch1-report-body-lead">{reportDisplay.body}</p>
              ) : null}
              {!pendingAiCoach && reportDisplay?.timingNote ? (
                <p className="dlp-orch1-report-timing">{reportDisplay.timingNote}</p>
              ) : null}
              {!pendingAiCoach && Array.isArray(reportDisplay?.bullets) && reportDisplay.bullets.length > 0 ? (
                <ul className="dlp-orch1-report-bullets">
                  {reportDisplay.bullets.map((line, idx) => (
                    <li key={`b-${idx}`}>{line}</li>
                  ))}
                </ul>
              ) : null}
            </section>

            <section className="dlp-orch1-report-links" aria-label="Study shortcuts">
              <h4 className="dlp-orch1-report-links-title">Pick up where you left off</h4>
              <p className="dlp-orch1-report-links-sub">Curated for this chapter — not generated text.</p>
              <div className="dlp-orch1-report-links-grid">
                <button
                  type="button"
                  className="dlp-orch1-report-link-tile dlp-orch1-report-link-tile--with-icon dlp-orch1-report-link-tile--brand-video"
                  onClick={() =>
                    leaveReportFor(() => {
                      setShowTextFallback(false);
                      updateStage(STAGES.VIDEO);
                    })
                  }
                >
                  <span className="dlp-orch1-report-tile-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="2" y="5" width="14" height="14" rx="2" />
                      <path d="M16 10l6-3v10l-6-3z" fill="currentColor" stroke="none" />
                    </svg>
                  </span>
                  <span className="dlp-orch1-report-tile-body">
                    <span className="dlp-orch1-report-link-k">Video</span>
                    <span className="dlp-orch1-report-link-d">Lesson walkthrough</span>
                  </span>
                </button>
                <button
                  type="button"
                  className="dlp-orch1-report-link-tile dlp-orch1-report-link-tile--with-icon dlp-orch1-report-link-tile--brand-examples"
                  onClick={() => leaveReportFor(() => updateStage(STAGES.EXAMPLES))}
                >
                  <span className="dlp-orch1-report-tile-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 6h16M4 12h10M4 18h14" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span className="dlp-orch1-report-tile-body">
                    <span className="dlp-orch1-report-link-k">Solved examples</span>
                    <span className="dlp-orch1-report-link-d">Step-by-step patterns</span>
                  </span>
                </button>
                <button
                  type="button"
                  className="dlp-orch1-report-link-tile dlp-orch1-report-link-tile--with-icon dlp-orch1-report-link-tile--brand-notes"
                  onClick={leaveReportForNotesUnderVideo}
                >
                  <span className="dlp-orch1-report-tile-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M6 4h9l3 3v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
                      <path d="M14 4v4h4" />
                    </svg>
                  </span>
                  <span className="dlp-orch1-report-tile-body">
                    <span className="dlp-orch1-report-link-k">Notes</span>
                    <span className="dlp-orch1-report-link-d">Text version of ideas</span>
                  </span>
                </button>
                <button
                  type="button"
                  className="dlp-orch1-report-link-tile dlp-orch1-report-link-tile--with-icon dlp-orch1-report-link-tile--accent"
                  onClick={openFlashcardsForLesson}
                >
                  <span className="dlp-orch1-report-tile-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="5" width="8" height="10" rx="1" />
                      <rect x="13" y="9" width="8" height="10" rx="1" />
                    </svg>
                  </span>
                  <span className="dlp-orch1-report-tile-body">
                    <span className="dlp-orch1-report-link-k">Flashcards</span>
                    <span className="dlp-orch1-report-link-d">Deck matched to this topic</span>
                  </span>
                </button>
              </div>
            </section>

            <div className="dlp-orch1-actions dlp-orch1-actions--dock dlp-orch1-actions--report-dock">
              {Number(lastScore?.percentage || 0) >= 70 ? (
                <>
                  <button type="button" className="dlp-orch1-btn dlp-orch1-btn--ghost" onClick={requestFreshQuizWithConfirm}>
                    New adaptive quiz attempt
                  </button>
                  <button
                    type="button"
                    className="dlp-orch1-btn dlp-orch1-btn--review"
                    onClick={() => setReportQuizReviewOpen(true)}
                  >
                    Review answers
                  </button>
                  <button
                    type="button"
                    className="dlp-orch1-btn dlp-orch1-btn--primary"
                    onClick={() => {
                      clearReportSnapshot(lessonId);
                      setReportQuizReviewOpen(false);
                      setPreserveCompletedQuiz(false);
                      onMoveToNextLesson?.();
                    }}
                  >
                    Continue to next chapter
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="dlp-orch1-btn dlp-orch1-btn--review"
                    onClick={() => setReportQuizReviewOpen(true)}
                  >
                    Review answers
                  </button>
                  <button type="button" className="dlp-orch1-btn dlp-orch1-btn--primary" onClick={requestFreshQuizWithConfirm}>
                    Retry with new adaptive quiz
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {quizHostActive ? (
        <div
          className={`dlp-orch1-pane dlp-orch1-quiz-host${quizUiVisible ? "" : " dlp-orch1-quiz-host--hidden"}`}
          data-journey-anchor="journey.quiz"
          data-journey-title="Lesson quiz"
        >
          <QuizSection
            lessonId={lessonId}
            resetKey={quizResetBase + attemptSeed}
            onQuizComplete={handleQuizCompleteLocal}
            enableSmartFeedback
            onQuizSessionPersist={persistJourneyQuizFull}
            initialCompletedSummary={quizSeedSummary}
            onReportReviewExit={
              reportQuizReviewOpen ? () => setReportQuizReviewOpen(false) : undefined
            }
          />
        </div>
      ) : null}

      {quizRestartModalOpen ? (
        <div
          className="dlp-orch1-modal-root"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dlp-quiz-restart-title"
        >
          <button
            type="button"
            className="dlp-orch1-modal-backdrop"
            aria-label="Close dialog"
            onClick={() => setQuizRestartModalOpen(false)}
          />
          <div className="dlp-orch1-modal-card">
            <h3 id="dlp-quiz-restart-title" className="dlp-orch1-modal-title">
              Start a new quiz attempt?
            </h3>
            <p className="dlp-orch1-modal-body">
              Your current quiz report, AI coach notes, and saved answer review will be cleared. The journey will switch
              to the quiz step (other steps lock until you finish). You will start a fresh adaptive quiz from question
              one.
            </p>
            <div className="dlp-orch1-modal-actions">
              <button type="button" className="dlp-orch1-btn dlp-orch1-btn--ghost" onClick={() => setQuizRestartModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="dlp-orch1-btn dlp-orch1-btn--primary" onClick={goToRetryQuiz}>
                Start new quiz
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {quizFirstStartModalOpen ? (
        <div
          className="dlp-orch1-modal-root"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dlp-quiz-first-start-title"
        >
          <button
            type="button"
            className="dlp-orch1-modal-backdrop"
            aria-label="Close dialog"
            onClick={() => setQuizFirstStartModalOpen(false)}
          />
          <div className="dlp-orch1-modal-card">
            <h3 id="dlp-quiz-first-start-title" className="dlp-orch1-modal-title">
              Ready to start this quiz?
            </h3>
            <p className="dlp-orch1-modal-body">
              This is your first attempt for this chapter. If you are ready, start now and do your best.
              You can review your results right after finishing. Good luck!
            </p>
            <div className="dlp-orch1-modal-actions">
              <button
                type="button"
                className="dlp-orch1-btn dlp-orch1-btn--ghost"
                onClick={() => setQuizFirstStartModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="dlp-orch1-btn dlp-orch1-btn--primary"
                onClick={() => {
                  setQuizFirstStartModalOpen(false);
                  emitJourneyAction("quiz.first-start.confirmed");
                  updateStage(STAGES.QUIZ);
                }}
              >
                Start quiz
              </button>
            </div>
          </div>
        </div>
      ) : null}

    </div>
  );
}

