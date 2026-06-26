import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import useFetchJson from "../../../../hooks/useFetchJson";
import MathHtml from "../../../common/MathHtml";
import VideoSection from "./VideoSection";
import NotesSection from "./NotesSection";
import QuizSection from "./QuizSection";
import { API_BASE_URL } from "../../../../constants/api.constants";
import { STORAGE_KEYS } from "../../../../constants/storage.constants";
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

const JOURNEY_ACTION_EVENT = "journey:action";

function toPlainText(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSolvedTitle(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  return raw.replace(/^(question|problem)\s*\d+\s*[-:—]\s*/i, "").trim();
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
  const [revealedExampleCount, setRevealedExampleCount] = useState(0);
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
  const [generatedAiExamples, setGeneratedAiExamples] = useState([]);
  const [aiExamplesHydrated, setAiExamplesHydrated] = useState(false);
  const [aiRated, setAiRated] = useState({});
  const [aiExampleLoading, setAiExampleLoading] = useState(false);
  const [bookmarkedExampleIds, setBookmarkedExampleIds] = useState([]);
  const [deletedAiExampleIds, setDeletedAiExampleIds] = useState([]);
  const [exampleModalOpen, setExampleModalOpen] = useState(false);
  const [deleteAiConfirm, setDeleteAiConfirm] = useState(null);
  const recentSeedIdsRef = useRef([]);
  const aiAddCycleRef = useRef(0);
  const exampleModalContentRef = useRef(null);
  const notesBelowVideoRef = useRef(null);
  const [notesScrollNonce, setNotesScrollNonce] = useState(0);
  const questionbankData = useFetchJson(`${API_BASE_URL}/api/education/questionbank`);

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

  /** Must run before paint / child effects: otherwise QuizSection can persist the previous lesson's summary under the new `lessonId`. */
  useLayoutEffect(() => {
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
    setRevealedExampleCount(0);
    setCurrentExampleIndex(0);
    setGeneratedAiExamples([]);
    setAiExamplesHydrated(false);
    setAiRated({});
    setAiExampleLoading(false);
    setBookmarkedExampleIds([]);
    setDeletedAiExampleIds([]);
    setExampleModalOpen(false);
    setDeleteAiConfirm(null);
    recentSeedIdsRef.current = [];
    aiAddCycleRef.current = 0;
    setStage(STAGES.VIDEO);
    onStageSectionChange?.(STAGE_TO_SECTION[STAGES.VIDEO]);
    // Intentionally only on lesson change; parent callback identities can change each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  const practiceItems = useMemo(() => {
    const sec = questionbankData?.sections?.find((item) => item?.course === lessonId);
    return Array.isArray(sec?.problems) ? sec.problems : [];
  }, [questionbankData, lessonId]);

  const hydrateAiPracticeSession = useCallback(async () => {
    if (!lessonId) return false;
    const token = getAuthToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
    const res = await fetch(
      `${API_BASE_URL}/api/journey/ai-practice/session/${encodeURIComponent(String(lessonId))}`,
      { headers },
    );
    if (!res.ok) return false;
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    const bookmarkedIds = Array.isArray(data?.bookmarkedIds) ? data.bookmarkedIds.map((x) => String(x)) : [];
    const aiRatingsRaw = data?.aiRatings && typeof data.aiRatings === "object" ? data.aiRatings : {};
    const aiRatings = {};
    Object.entries(aiRatingsRaw).forEach(([k, v]) => {
      const sid = String(k || "").trim();
      const rv = Number(v);
      if (!sid || !Number.isFinite(rv)) return;
      const safe = Math.max(1, Math.min(5, Math.round(rv)));
      aiRatings[sid] = safe;
    });
    setGeneratedAiExamples(
      items.filter((x) => x && x.id).map((x) => ({
        id: x.id,
        title: x.title || "AI-generated variant",
        prompt: x.prompt || "",
        answer: x.answer || "",
        aiPending: Boolean(x.aiPending),
      })),
    );
    setBookmarkedExampleIds(bookmarkedIds);
    setAiRated(aiRatings);
    return true;
  }, [lessonId]);

  useEffect(() => {
    if (!lessonId) return;
    let cancelled = false;
    (async () => {
      let hydrated = false;
      try {
        hydrated = await hydrateAiPracticeSession();
      } catch {
        /* noop */
      } finally {
        // Enable autosave only after a successful server hydration
        // to avoid overwriting DB with pre-hydration local defaults.
        if (!cancelled) setAiExamplesHydrated(Boolean(hydrated));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonId, hydrateAiPracticeSession]);

  useEffect(() => {
    if (!lessonId || !aiExamplesHydrated) return;
    const token = getAuthToken();
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    void fetch(`${API_BASE_URL}/api/journey/ai-practice/session/${encodeURIComponent(String(lessonId))}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ items: generatedAiExamples, bookmarkedIds: bookmarkedExampleIds, aiRatings: aiRated }),
    }).catch(() => {});
  }, [lessonId, aiExamplesHydrated, generatedAiExamples, bookmarkedExampleIds, aiRated]);

  const exampleBank = useMemo(() => {
    const base = (practiceItems || []).map((p, idx) => ({
      id: p.id ?? `p_${idx}`,
      title: p.title || `Solved problem ${idx + 1}`,
      prompt: p.question || "",
      answer: p.solution || "",
      aiGenerated: false,
    }));
    const deletedSet = new Set(deletedAiExampleIds.map((x) => String(x)));
    const aiItems = generatedAiExamples
      .filter((x) => {
        const sid = String(x?.id || "");
        return sid ? !deletedSet.has(sid) : true;
      })
      .map((x, idx) => ({
        id: x.id ?? `aip_local_${idx}`,
        title: x.title || "AI-generated variant",
        prompt: x.prompt || "",
        answer: x.answer || "",
        aiGenerated: true,
        aiPending: Boolean(x.aiPending),
      }));
    return [...base, ...aiItems];
  }, [practiceItems, generatedAiExamples, deletedAiExampleIds]);
  const visibleExamples = useMemo(
    () => exampleBank.slice(0, Math.max(0, Math.min(revealedExampleCount, exampleBank.length))),
    [exampleBank, revealedExampleCount],
  );
  const hasPendingAiExample = useMemo(
    () => generatedAiExamples.some((item) => Boolean(item?.aiPending)),
    [generatedAiExamples],
  );

  useEffect(() => {
    setCurrentExampleIndex((prev) => Math.max(0, Math.min(prev, Math.max(0, exampleBank.length - 1))));
    setRevealedExampleCount((prev) => {
      const baseCount = Math.max(0, practiceItems.length);
      const max = Math.max(baseCount, exampleBank.length || 0);
      // Keep revealed count monotonic so restored AI items do not disappear
      // after refresh when base examples load before hydrated AI session.
      return Math.max(baseCount, prev || 0, max);
    });
  }, [exampleBank.length, practiceItems.length]);

  const handleAddAiExample = useCallback(async () => {
    if (!lessonId || !practiceItems.length || aiExampleLoading) return;
    const token = getAuthToken();
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const recentSeedIds = new Set(recentSeedIdsRef.current.slice(-4));
    const candidates = practiceItems.filter((item) => {
      const sid = item?.id != null ? String(item.id) : "";
      return sid ? !recentSeedIds.has(sid) : true;
    });
    const pool = candidates.length ? candidates : practiceItems;
    const seed = pool[Math.floor(Math.random() * pool.length)] || practiceItems[0];
    if (!seed) return;
    if (seed?.id != null) {
      const next = [...recentSeedIdsRef.current, String(seed.id)];
      recentSeedIdsRef.current = next.slice(-8);
    }

    const generatedIds = new Set(generatedAiExamples.map((x) => String(x.id || "")));

    const cyclePos = aiAddCycleRef.current % 4;
    const shouldForceGenerate = cyclePos === 3; // 3 from pool, then 1 new
    if (!shouldForceGenerate) {
      try {
        const excludeIds = Array.from(generatedIds).filter(Boolean).join(",");
        const picked = await fetch(
          `${API_BASE_URL}/api/journey/ai-practice/pick?lesson_slug=${encodeURIComponent(String(lessonId))}${excludeIds ? `&exclude_ids=${encodeURIComponent(excludeIds)}` : ""}`,
          { headers: token ? { Authorization: `Bearer ${token}` } : undefined },
        );
        if (picked.ok) {
          const pj = await picked.json();
          const pq = pj?.question;
          if (pq?.id && !generatedIds.has(String(pq.id))) {
            setDeletedAiExampleIds((prev) => prev.filter((id) => id !== String(pq.id)));
            setGeneratedAiExamples((prev) => [
              ...prev,
              {
                id: pq.id,
                title: pq.title || "AI-generated variant",
                prompt: pq.question || "",
                answer: pq.solution || "",
              },
            ]);
            const nextCount = Math.max(practiceItems.length, revealedExampleCount + 1);
            setRevealedExampleCount(nextCount);
            setCurrentExampleIndex(nextCount - 1);
            emitJourneyAction("examples.add_ai_question", { nextCount, source: "accepted_pool" });
            aiAddCycleRef.current += 1;
            return;
          }
        }
      } catch {
        /* noop */
      }
    }

    const pendingId = `aip_pending_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const pendingNextCount = Math.max(practiceItems.length, revealedExampleCount + 1);
    setGeneratedAiExamples((prev) => [
      ...prev,
      {
        id: pendingId,
        title: "AI-generated variant",
        prompt: "",
        answer: "",
        aiPending: true,
      },
    ]);
    setRevealedExampleCount(pendingNextCount);
    setCurrentExampleIndex(pendingNextCount - 1);

    try {
      setAiExampleLoading(true);
      const gen = await fetch(`${API_BASE_URL}/api/journey/ai-practice/generate`, {
        method: "POST",
        headers,
        body: JSON.stringify({ lessonSlug: lessonId, seedProblem: seed }),
      });
      if (!gen.ok) {
        setGeneratedAiExamples((prev) => prev.filter((x) => x.id !== pendingId));
        setRevealedExampleCount((prev) => Math.max(practiceItems.length, prev - 1));
        setCurrentExampleIndex((prev) => Math.max(0, prev - 1));
        return;
      }
      const gj = await gen.json();
      const q = gj?.question;
      if (!q?.id) {
        setGeneratedAiExamples((prev) => prev.filter((x) => x.id !== pendingId));
        setRevealedExampleCount((prev) => Math.max(practiceItems.length, prev - 1));
        setCurrentExampleIndex((prev) => Math.max(0, prev - 1));
        return;
      }
      setGeneratedAiExamples((prev) =>
        prev.map((x) =>
          x.id === pendingId
            ? {
                id: q.id,
                title: q.title || "AI-generated variant",
                prompt: q.question || "",
                answer: q.solution || "",
                aiPending: false,
              }
            : x,
        ),
      );
      setDeletedAiExampleIds((prev) => prev.filter((id) => id !== String(q.id)));
      emitJourneyAction("examples.add_ai_question", { nextCount: pendingNextCount, source: "generated_new" });
      aiAddCycleRef.current += 1;
    } catch {
      setGeneratedAiExamples((prev) => prev.filter((x) => x.id !== pendingId));
      setRevealedExampleCount((prev) => Math.max(practiceItems.length, prev - 1));
      setCurrentExampleIndex((prev) => Math.max(0, prev - 1));
    } finally {
      setAiExampleLoading(false);
    }
  }, [aiExampleLoading, emitJourneyAction, lessonId, practiceItems, revealedExampleCount, generatedAiExamples]);

  const submitAiPracticeRating = useCallback(
    async (itemId, rating) => {
      if (!itemId || aiRated[itemId]) return;
      const safe = Math.max(1, Math.min(5, Number(rating) || 0));
      if (!safe) return;
      setAiRated((prev) => ({ ...prev, [itemId]: safe }));
      try {
        const token = getAuthToken();
        const headers = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;
        await fetch(`${API_BASE_URL}/api/journey/ai-practice/${encodeURIComponent(String(itemId))}/rate`, {
          method: "POST",
          headers,
          body: JSON.stringify({ rating: safe }),
        });
      } catch {
        // keep local state
      }
    },
    [aiRated],
  );

  const pickAiPracticeRatingDraft = useCallback((itemId, star, event) => {
    const sid = String(itemId || "").trim();
    const safeStar = Math.max(1, Math.min(5, Number(star) || 0));
    if (!sid || !safeStar) return;

    const ratingRoot = event?.currentTarget?.closest?.(".question-ai-rating-pick");
    if (ratingRoot) {
      ratingRoot.setAttribute("data-selected-rating", String(safeStar));
      const nodes = Array.from(ratingRoot.querySelectorAll(".question-ai-star-icon-btn"));
      nodes.forEach((btn, idx) => {
        if (idx < safeStar) btn.classList.add("question-ai-star-icon-btn--active");
        else btn.classList.remove("question-ai-star-icon-btn--active");
      });
      const submitBtn = ratingRoot.querySelector(".question-ai-submit-btn");
      if (submitBtn) submitBtn.disabled = false;
    }
  }, []);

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
        // No quiz report for this lesson — don't open an empty report shell (e.g. after switching from another lesson's review).
        if (stage !== STAGES.VIDEO) updateStage(STAGES.VIDEO);
        else onSubPartChanged?.("video");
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
    const aiQuizRatings = progressQuizSummary?.aiQuizRatings;
    if (fb !== undefined && fb !== null && typeof fb === "object") {
      return {
        ...lastResult,
        perQuestionFeedback: fb,
        ...(aiQuizRatings && typeof aiQuizRatings === "object" ? { aiQuizRatings } : {}),
      };
    }
    if (aiQuizRatings && typeof aiQuizRatings === "object") {
      return { ...lastResult, aiQuizRatings };
    }
    return lastResult;
  }, [completedQuizThisSession, lastResult, progressQuizSummary?.perQuestionFeedback, progressQuizSummary?.aiQuizRatings]);
  const examplesCatalogText = useMemo(
    () =>
      exampleBank.map((item, index) => {
        const i = index + 1;
        return `Question ${i} title: ${item.title}. Prompt: ${item.prompt}.`;
      }).join(" "),
    [exampleBank],
  );
  const toggleExampleBookmark = useCallback((itemId) => {
    const sid = String(itemId || "").trim();
    if (!sid) return;
    setBookmarkedExampleIds((prev) => (prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]));
  }, []);
  const handleDeleteAiExample = useCallback(
    async (itemId) => {
      const sid = String(itemId || "").trim();
      if (!sid) return;
      setDeleteAiConfirm(null);
      setDeletedAiExampleIds((prev) => (prev.includes(sid) ? prev : [...prev, sid]));
      setGeneratedAiExamples((prev) => prev.filter((x) => String(x.id) !== sid));
      setBookmarkedExampleIds((prev) => prev.filter((id) => id !== sid));
      setAiRated((prev) => {
        const next = { ...prev };
        delete next[sid];
        return next;
      });
      setCurrentExampleIndex((prev) => Math.max(0, prev - 1));
      if (!lessonId) return;
      try {
        const token = getAuthToken();
        const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
        await fetch(
          `${API_BASE_URL}/api/journey/ai-practice/session/${encodeURIComponent(String(lessonId))}/item/${encodeURIComponent(sid)}`,
          { method: "DELETE", headers },
        );
      } catch {
        /* keep optimistic local state */
      }
    },
    [lessonId],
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

  useEffect(() => {
    if (stage !== STAGES.EXAMPLES || !exampleModalOpen) return;
    const host = exampleModalContentRef.current;
    if (!host) return;
    const mj = window.MathJax;
    if (!mj?.typesetPromise) return;
    const id = window.requestAnimationFrame(() => {
      void mj.typesetPromise([host]).catch(() => {});
    });
    return () => window.cancelAnimationFrame(id);
  }, [stage, exampleModalOpen, currentExampleIndex, aiRated]);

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
                Solved questions: {visibleExamples.length}
              </p>
              <div className="dlp-orch1-example-grid">
                {visibleExamples.map((item, index) => {
                  const isBookmarked = bookmarkedExampleIds.includes(String(item.id));
                  return (
                    <button
                      key={`example-tile-${item.id}-${index}`}
                      type="button"
                      className={`dlp-orch1-example-tile${item.aiGenerated ? " dlp-orch1-example-tile--ai" : ""}${
                        item.aiPending ? " dlp-orch1-example-tile--pending" : ""
                      }`}
                      onClick={() => {
                        setCurrentExampleIndex(index);
                        setExampleModalOpen(true);
                      }}
                    >
                      {item.aiGenerated ? (
                        <div className="dlp-orch1-example-tile-meta">
                          <span
                            role="button"
                            tabIndex={0}
                            className="dlp-orch1-example-tile-delete"
                            aria-label="Delete this AI example"
                            onClick={(event) => {
                              event.stopPropagation();
                              setDeleteAiConfirm({
                                id: String(item.id || ""),
                                title: normalizeSolvedTitle(item.title) || `Example ${index + 1}`,
                              });
                            }}
                            onKeyDown={(event) => {
                              if (event.key !== "Enter" && event.key !== " ") return;
                              event.preventDefault();
                              event.stopPropagation();
                              setDeleteAiConfirm({
                                id: String(item.id || ""),
                                title: normalizeSolvedTitle(item.title) || `Example ${index + 1}`,
                              });
                            }}
                          >
                            -
                          </span>
                          <span className="dlp-orch1-example-tile-ai-tag">AI</span>
                        </div>
                      ) : null}
                      <span className="dlp-orch1-example-tile-k">{`Example ${index + 1}`}</span>
                      {item.aiPending ? (
                        <span className="dlp-orch1-example-tile-pending">
                          <span className="dlp-orch1-example-tile-pending-dot" />
                          Generating a new AI example...
                        </span>
                      ) : (
                        <span className="dlp-orch1-example-tile-title">
                          {normalizeSolvedTitle(item.title) || "Solved question"}
                        </span>
                      )}
                      {isBookmarked ? <span className="dlp-orch1-example-tile-mark">Bookmarked</span> : null}
                    </button>
                  );
                })}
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
              onClick={() => void handleAddAiExample()}
              disabled={!practiceItems.length || aiExampleLoading || hasPendingAiExample}
              style={
                !practiceItems.length || aiExampleLoading || hasPendingAiExample
                  ? { opacity: 0.5, cursor: "not-allowed" }
                  : undefined
              }
            >
              Add AI Example
            </button>
            <button type="button" className="dlp-orch1-btn dlp-orch1-btn--primary" onClick={requestFreshQuizWithConfirm}>
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {stage === STAGES.EXAMPLES && exampleModalOpen ? (
        <div className="dlp-orch1-modal-root" role="dialog" aria-modal="true" aria-labelledby="dlp-example-modal-title">
          <button
            type="button"
            className="dlp-orch1-modal-backdrop"
            aria-label="Close example dialog"
            onClick={() => setExampleModalOpen(false)}
          />
          <div ref={exampleModalContentRef} className="dlp-orch1-modal-card dlp-orch1-example-modal-card">
            {exampleBank[currentExampleIndex]?.aiPending ? (
              <div className="dlp-orch1-ai-loading">
                <div className="dlp-orch1-ai-loading-dot" />
                <p>Generating a new AI solved example...</p>
              </div>
            ) : (
              <>
                <div className="dlp-orch1-example-modal-head">
                  {(() => {
                    const modalExampleId = String(exampleBank[currentExampleIndex]?.id || "");
                    const modalBookmarked = bookmarkedExampleIds.includes(modalExampleId);
                    return (
                      <>
                  <h3 id="dlp-example-modal-title">{`Example ${currentExampleIndex + 1}`}</h3>
                  <button
                    type="button"
                    className={`dlp-orch1-btn dlp-orch1-btn--ghost${
                      modalBookmarked
                        ? " dlp-orch1-btn--bookmark-active"
                        : ""
                    }`}
                    onClick={() => toggleExampleBookmark(exampleBank[currentExampleIndex]?.id)}
                  >
                    {modalBookmarked ? "Bookmarked" : "Bookmark"}
                  </button>
                      </>
                    );
                  })()}
                </div>
                {exampleBank[currentExampleIndex]?.title ? (
                  <p className="dlp-orch1-example-subtitle">{normalizeSolvedTitle(exampleBank[currentExampleIndex]?.title)}</p>
                ) : null}
                {exampleBank[currentExampleIndex]?.aiGenerated ? <p className="question-ai-chip">AI-generated variant</p> : null}
                <section className="dlp-orch1-example-modal-block dlp-orch1-example-modal-block--question" aria-label="Question">
                  <p className="dlp-orch1-example-modal-block-k">Question</p>
                  <MathHtml
                    className="question-html"
                    html={exampleBank[currentExampleIndex]?.prompt || "<p>No solved problem available.</p>"}
                  />
                </section>
                <details className="dlp-orch1-example-answer-details">
                  <summary>View Answer</summary>
                  <section className="dlp-orch1-example-modal-block dlp-orch1-example-modal-block--answer" aria-label="Answer">
                    <p className="dlp-orch1-example-modal-block-k">Answer</p>
                    <MathHtml className="answer-html" html={exampleBank[currentExampleIndex]?.answer || "<p>No answer yet.</p>"} />
                  </section>
                </details>
                {exampleBank[currentExampleIndex]?.aiGenerated ? (
                  <div className="question-ai-rating">
                    {aiRated[exampleBank[currentExampleIndex]?.id] ? (
                      <p>Thanks for rating: {"★".repeat(aiRated[exampleBank[currentExampleIndex]?.id])}</p>
                    ) : (
                      <div className="question-ai-rating-pick" data-selected-rating="0">
                        <div className="question-ai-stars question-ai-stars--graphic">
                          {[1, 2, 3, 4, 5].map((star) => {
                            const itemId = exampleBank[currentExampleIndex]?.id;
                            return (
                              <button
                                key={star}
                                type="button"
                                className="question-ai-star-icon-btn"
                                onClick={(event) => pickAiPracticeRatingDraft(itemId, star, event)}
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
                          onClick={(event) => {
                            const itemId = exampleBank[currentExampleIndex]?.id;
                            const ratingRoot = event?.currentTarget?.closest?.(".question-ai-rating-pick");
                            let draft = Number(ratingRoot?.getAttribute("data-selected-rating") || 0);
                            if (!draft && ratingRoot) {
                              draft = ratingRoot.querySelectorAll(".question-ai-star-icon-btn--active").length;
                            }
                            if (!draft) return;
                            void submitAiPracticeRating(itemId, draft);
                          }}
                        >
                          Submit rating
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}
                <div className="dlp-orch1-modal-actions dlp-orch1-example-modal-actions">
                  <button
                    type="button"
                    className="dlp-orch1-btn dlp-orch1-btn--ghost"
                    onClick={() => setCurrentExampleIndex((prev) => Math.max(0, prev - 1))}
                    disabled={currentExampleIndex <= 0}
                  >
                    Previous
                  </button>
                  <button type="button" className="dlp-orch1-btn dlp-orch1-btn--ghost" onClick={() => setExampleModalOpen(false)}>
                    Close
                  </button>
                  <button
                    type="button"
                    className="dlp-orch1-btn dlp-orch1-btn--primary"
                    onClick={() =>
                      setCurrentExampleIndex((prev) => Math.min(Math.max(0, visibleExamples.length - 1), prev + 1))
                    }
                    disabled={currentExampleIndex >= Math.max(0, visibleExamples.length - 1)}
                  >
                    Next
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {deleteAiConfirm ? (
        <div className="dlp-orch1-modal-root" role="dialog" aria-modal="true" aria-labelledby="dlp-delete-ai-title">
          <button
            type="button"
            className="dlp-orch1-modal-backdrop"
            aria-label="Close delete dialog"
            onClick={() => setDeleteAiConfirm(null)}
          />
          <div className="dlp-orch1-modal-card dlp-orch1-delete-ai-modal">
            <h3 id="dlp-delete-ai-title" className="dlp-orch1-modal-title">
              Delete AI example?
            </h3>
            <p className="dlp-orch1-modal-body">
              This will remove <strong>{deleteAiConfirm.title}</strong> only from your account session for this lesson.
            </p>
            <div className="dlp-orch1-modal-actions">
              <button type="button" className="dlp-orch1-btn dlp-orch1-btn--ghost" onClick={() => setDeleteAiConfirm(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="dlp-orch1-btn dlp-orch1-btn--danger"
                onClick={() => handleDeleteAiExample(deleteAiConfirm.id)}
              >
                Delete
              </button>
            </div>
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

