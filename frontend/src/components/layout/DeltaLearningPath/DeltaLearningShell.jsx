// frontend/src/components/layout/DeltaLearningPath/DeltaLearningShell.jsx
import React, { useState, useEffect, useCallback, useMemo, useContext, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import fetchInstance from '../../../api/fetchInstance';

import {
  LESSONS,
  fetchJourneyLessons,
  buildInitialLocks,
  buildLocksFromQuizScores,
  mergeLocksPreservingUnlocked,
  isLessonActive,
  getFirstActiveLesson,
} from "./config/lessonConfig";
import {
  REPORT_RESTORE_CONTEXT_KEY,
  REPORT_RESTORE_FLAG,
  REPORT_RESTORE_LESSON_KEY,
  REPORT_RESTORE_RETURN_URL_KEY,
  REPORT_SNAPSHOT_PREFIX,
} from "./config/lessonStudyLinks";
import { VIDEO_URLS } from "./config/videoConfig";
import { suggestedVideos } from "./config/suggestedVideoConfig";
import { STORAGE_KEYS } from "../../../constants/storage.constants";
import { DEFAULT_MALE_AVATAR, DEFAULT_FEMALE_AVATAR } from "../../../constants/onboarding.constants";

import Sidebar from "./components/Sidebar";
import JourneyLessonOrchestrator from "./components/JourneyLessonOrchestrator";
import LockedLessonModal from "./components/LockedLessonModal";
import ControllerDrawer from "./components/ControllerDrawer";
import { PageDataContext } from "../../../PageDataContext";
const JOURNEY_ACTION_EVENT = "journey:action";
const JOURNEY_LAST_VIEW_KEY = "dlp_journey_last_view_v1";

function readJourneyLastView() {
  try {
    const raw = sessionStorage.getItem(JOURNEY_LAST_VIEW_KEY) || "";
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const lessonId = String(parsed?.lessonId || "").trim();
    const section = String(parsed?.section || "").trim();
    const subPart = String(parsed?.subPart || "").trim();
    if (!lessonId) return null;
    return { lessonId, section, subPart };
  } catch {
    return null;
  }
}

function writeJourneyLastView(value) {
  try {
    if (!value?.lessonId) return;
    sessionStorage.setItem(JOURNEY_LAST_VIEW_KEY, JSON.stringify(value));
  } catch {
    // no-op
  }
}

// Custom hook for responsive design
const useResponsive = () => {
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth;
      setIsMobile(width <= 768);
      setIsTablet(width > 768 && width <= 1024);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  return { isMobile, isTablet };
};

export default function DeltaLearningShell({ backTo = "/" }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isMobile } = useResponsive();

  const [lessons, setLessons] = useState([]);
  const [lessonsLoaded, setLessonsLoaded] = useState(false);
  const [activeLesson, setActiveLesson] = useState("");
  const [section, setSection] = useState("video");
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);

  const [quizScores, setQuizScores] = useState({});
  /** Full adaptive quiz snapshots from DB (`journey_quiz_attempts`), keyed by lesson id. */
  const [journeyQuizAttempts, setJourneyQuizAttempts] = useState({});
  const [quizScoresLoaded, setQuizScoresLoaded] = useState(false);

  const [lockedLessons, setLockedLessons] = useState({});
  const [lockedLessonsLoaded, setLockedLessonsLoaded] = useState(false);

  const [quizResetKeys, setQuizResetKeys] = useState({});
  const [lockedModalOpen, setLockedModalOpen] = useState(false);
  const [lockedTargetLessonId, setLockedTargetLessonId] = useState(null);
  const [lockedModalMode, setLockedModalMode] = useState("locked");
  const hasAutoNavigatedToLastUnlocked = useRef(false);

  const [showUnlockToast, setShowUnlockToast] = useState(false);
  const [unlockedLessonTitle, setUnlockedLessonTitle] = useState("");

  const [showResetAllModal, setShowResetAllModal] = useState(false);
  const [isControllerDrawerOpen, setIsControllerDrawerOpen] = useState(false);
  const [currentVideoTime, setCurrentVideoTime] = useState(0);
  const [lessonSubPart, setLessonSubPart] = useState("video");
  const [journeyQuizLocked, setJourneyQuizLocked] = useState(false);
  const pendingReportRestoreLessonRef = useRef("");
  /** When switching lessons intentionally (e.g. locked-lesson modal → quiz), avoid resetting guided step to video. */
  const pendingGuidedSubPartAfterLessonChangeRef = useRef(null);
  const pendingRestoreUrlCleanupRef = useRef(false);
  const emitJourneyAction = useCallback((action, meta = {}) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent(JOURNEY_ACTION_EVENT, {
        detail: {
          action,
          meta: {
            lessonId: activeLesson || "",
            section,
            ...meta,
          },
        },
      }),
    );
  }, [activeLesson, section]);

  // Use existing PageDataContext for sharing context with chatbot/controller
  const { setPageData } = useContext(PageDataContext);

  // Save journey progress to database
  const saveProgress = async (progress) => {
    try {
      await fetchInstance('/api/journey/progress', 'PUT', progress, {
        'Content-Type': 'application/json',
      });
    } catch (error) {
      console.error('Failed to save progress:', error);
    }
  };

  // Load lessons from Education list to keep journey order/content in sync.
  useEffect(() => {
    let isMounted = true;

    const loadLessons = async () => {
      try {
        const journeyLessons = await fetchJourneyLessons();
        if (isMounted) setLessons(journeyLessons);
      } catch (error) {
        console.error("Failed to load journey lessons from courses.json:", error);
        if (isMounted) setLessons(LESSONS);
      } finally {
        if (isMounted) setLessonsLoaded(true);
      }
    };

    loadLessons();
    return () => {
      isMounted = false;
    };
  }, []);

  // Clean temporary "go to last" query param from URL.
  useEffect(() => {
    if (searchParams.get("goto") === "last") {
      navigate("/learning", { replace: true });
    }
  }, [searchParams, navigate]);

  useEffect(() => {
    if (!lessonsLoaded || !lessons.length) return;
    const lessonValues = searchParams.getAll("lesson");
    const restoreValues = searchParams.getAll("restoreReport");
    const queryLesson = lessonValues.length ? lessonValues[lessonValues.length - 1] : "";
    const queryWantsRestore = restoreValues.length
      ? restoreValues[restoreValues.length - 1] === "1"
      : false;
    const hasRestoreFlag = (() => {
      try {
        return sessionStorage.getItem(REPORT_RESTORE_FLAG) === "1";
      } catch {
        return false;
      }
    })();
    const wantsReportRestore = queryWantsRestore || hasRestoreFlag;
    if (!wantsReportRestore) return;

    let fromContext = "";
    try {
      const raw = sessionStorage.getItem(REPORT_RESTORE_CONTEXT_KEY) || "";
      if (raw) {
        const ctx = JSON.parse(raw);
        fromContext = String(ctx?.lessonId || "").trim();
      }
    } catch {
      fromContext = "";
    }

    const fromQuery = queryLesson || "";
    let fromStorage = "";
    try {
      fromStorage = sessionStorage.getItem(REPORT_RESTORE_LESSON_KEY) || "";
    } catch {
      fromStorage = "";
    }
    // If URL explicitly provides a lesson, it must win over any stale session context.
    const candidateIds = [fromQuery, fromContext, fromStorage].filter(Boolean);
    const targetLessonId = candidateIds.find((id) => lessons.some((l) => l.id === id)) || "";
    if (!targetLessonId) return;

    // If DB progress is still loading/stale, seed restore data from local report snapshot for this lesson.
    try {
      const raw = sessionStorage.getItem(`${REPORT_SNAPSHOT_PREFIX}${targetLessonId}`) || "";
      if (raw) {
        const snap = JSON.parse(raw);
        const snapScore = snap?.lastScore;
        if (snapScore && Number(snapScore.total) > 0) {
          const score = Number(snapScore.score) || 0;
          const total = Number(snapScore.total) || 0;
          const percentage =
            typeof snapScore.percentage === "number"
              ? snapScore.percentage
              : total > 0
                ? (score / total) * 100
                : 0;
          const snapLastResult = snap?.lastResult ?? null;
          const snapAiReport = snap?.aiQuizReport ?? null;

          setQuizScores((prev) => ({
            ...prev,
            [targetLessonId]: {
              ...(prev[targetLessonId] || {}),
              score,
              total,
              percentage,
              retryPending: false,
              lastResult: snapLastResult,
              aiQuizReport: snapAiReport,
            },
          }));

          setJourneyQuizAttempts((prev) => ({
            ...prev,
            [targetLessonId]: {
              ...(prev[targetLessonId] || {}),
              score,
              total,
              percentage,
              lastResult: snapLastResult,
              aiQuizReport: snapAiReport,
            },
          }));
        }
      }
    } catch {
      // no-op
    }

    pendingReportRestoreLessonRef.current = targetLessonId;
    hasAutoNavigatedToLastUnlocked.current = true;
    setActiveLesson(targetLessonId);
    setSection("quiz");
    setLessonSubPart("report");
    pendingRestoreUrlCleanupRef.current = true;
    // Consume restore state once so stale values can never hijack later navigation.
    try {
      sessionStorage.removeItem(REPORT_RESTORE_FLAG);
      sessionStorage.removeItem(REPORT_RESTORE_LESSON_KEY);
      sessionStorage.removeItem(REPORT_RESTORE_CONTEXT_KEY);
      sessionStorage.removeItem(REPORT_RESTORE_RETURN_URL_KEY);
    } catch {
      // no-op
    }
  }, [lessonsLoaded, lessons, searchParams, navigate]);

  useEffect(() => {
    if (!pendingRestoreUrlCleanupRef.current) return;
    if (!activeLesson || lessonSubPart !== "report") return;
    pendingRestoreUrlCleanupRef.current = false;
    navigate("/learning", { replace: true });
  }, [activeLesson, lessonSubPart, navigate]);

  // Keep active lesson valid if lessons list changes.
  useEffect(() => {
    if (!lessons.length) return;
    const restoreValues = searchParams.getAll("restoreReport");
    const lessonValues = searchParams.getAll("lesson");
    const wantsRestoreFromQuery = restoreValues.length
      ? restoreValues[restoreValues.length - 1] === "1"
      : false;
    const restoreLessonFromQuery = lessonValues.length ? lessonValues[lessonValues.length - 1] : "";

    // During report-restore deep links, avoid overriding the target lesson with first active.
    if (wantsRestoreFromQuery && restoreLessonFromQuery) return;

    const isCurrentLessonValid = Boolean(activeLesson && lessons.some((l) => l.id === activeLesson));
    if (isCurrentLessonValid) return;

    // Initial empty selection is resolved after journey locks load (furthest unlocked lesson).
    if (!activeLesson) return;

    const firstActiveLesson = getFirstActiveLesson(lessons);
    setActiveLesson(firstActiveLesson?.id || lessons[0].id);
    setSection("video");
  }, [lessons, activeLesson, searchParams]);

  // Load journey progress from database once lessons are ready.
  useEffect(() => {
    if (!lessonsLoaded || lessons.length === 0) return;

    const loadProgress = async () => {
      try {
        const response = await fetchInstance('/api/journey/progress');
        const incomingQuizScores = response?.quiz_scores || {};
        const incomingLocks = response?.locked_lessons || {};
        const incomingAttempts = response?.journey_quiz_attempts || {};

        // Set quiz scores
        setQuizScores(incomingQuizScores);
        setJourneyQuizAttempts(incomingAttempts);
        setQuizScoresLoaded(true);

        // Derive locks from quiz scores, but never re-lock lessons that were already unlocked
        // (e.g. retaking an earlier quiz below 70% must not close later content).
        const computedLocks = buildLocksFromQuizScores(lessons, incomingQuizScores);
        const mergedLocks = mergeLocksPreservingUnlocked(lessons, computedLocks, incomingLocks);
        setLockedLessons(mergedLocks);

        const hasLockMismatch = lessons.some(
          (lesson) => Boolean(incomingLocks?.[lesson.id]) !== Boolean(mergedLocks[lesson.id]),
        );

        if (hasLockMismatch || Object.keys(incomingLocks).length === 0) {
          await saveProgress({
            locked_lessons: mergedLocks,
            quiz_scores: incomingQuizScores,
          });
        }
      } catch (error) {
        console.error('Failed to load progress:', error);
        setQuizScores({});
        setJourneyQuizAttempts({});
        setQuizScoresLoaded(true);
        const locks = buildInitialLocks(lessons);
        setLockedLessons(locks);
      } finally {
        setLockedLessonsLoaded(true);
      }
    };

    loadProgress();
  }, [lessonsLoaded, lessons]);

  // Save progress to database when both states are loaded and changed
  useEffect(() => {
    if (quizScoresLoaded && lockedLessonsLoaded && Object.keys(lockedLessons).length > 0) {
      const timeoutId = setTimeout(() => {
        saveProgress({ locked_lessons: lockedLessons, quiz_scores: quizScores });
      }, 100); // Small delay to ensure state updates are complete
      return () => clearTimeout(timeoutId);
    }
  }, [quizScores, lockedLessons, quizScoresLoaded, lockedLessonsLoaded]);

  // Get current lesson object (needed by multiple hooks)
  const lesson = useMemo(() => {
    if (!lessons.length) return null;
    if (!activeLesson) return null;
    return lessons.find((l) => l.id === activeLesson) || null;
  }, [lessons, activeLesson]);

  // Update PageDataContext when lesson, section, or video time changes
  // This provides context to both FloatingChatBot and Controller
  useEffect(() => {
    if (lesson) {
      const contextData = {
        lesson: {
          id: lesson.id,
          title: lesson.title,
          topic: lesson.topic,
        },
        section: section,
        videoUrl: VIDEO_URLS[lesson.id]?.videoURL,
        currentTime: section === "video" ? currentVideoTime : 0,
      };
      
      // Include suggested videos URLs when in suggested section
      if (section === "suggested") {
        const videos = suggestedVideos[lesson.id] || [];
        contextData.suggestedVideos = videos;
        console.log(`[DeltaLearningShell] Lesson: ${lesson.id}, Suggested videos:`, videos);
      }
      
      setPageData(contextData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson, section, currentVideoTime]);

  // Handle sidebar state on mobile/desktop transition
  useEffect(() => {
    if (isMobile) {
      setSidebarOpen(false);
    } else {
      setSidebarOpen(true);
    }
  }, [isMobile]);

  // Force re-render on sidebar open/close to ensure content renders properly
  useEffect(() => {
    // Small delay to allow DOM to update after sidebar transition
    const timer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 350);
    return () => clearTimeout(timer);
  }, [sidebarOpen]);

  // MathJax re-typeset
  useEffect(() => {
    if (window.MathJax && window.MathJax.typesetPromise) {
      const t = setTimeout(() => {
        window.MathJax.typesetPromise().catch((err) =>
          console.error("MathJax error:", err)
        );
      }, 100);
      return () => clearTimeout(t);
    }
  }, [section, activeLesson, sidebarOpen, isMobile, isControllerDrawerOpen]);

  const getLastUnlockedLesson = useCallback(() => {
    let lastUnlocked = null;

    lessons.forEach((l) => {
      if (!isLessonActive(l)) return;
      if (!lockedLessons[l.id]) {
        lastUnlocked = l;
      }
    });

    return lastUnlocked;
  }, [lessons, lockedLessons]);

  // Always land on the last unlocked lesson when opening Journey.
  useEffect(() => {
    if (!lessonsLoaded || !lockedLessonsLoaded || lessons.length === 0) return;
    if (hasAutoNavigatedToLastUnlocked.current) return;
    if (pendingReportRestoreLessonRef.current) return;

    const savedView = readJourneyLastView();
    const savedLesson = savedView?.lessonId
      ? lessons.find((l) => l.id === savedView.lessonId)
      : null;
    const canRestoreSavedLesson =
      Boolean(savedLesson) && isLessonActive(savedLesson) && !lockedLessons[savedLesson.id];

    const lastUnlocked = getLastUnlockedLesson();
    const firstActive = getFirstActiveLesson(lessons);
    const targetLesson = lastUnlocked || firstActive;

    if (targetLesson?.id && targetLesson.id !== activeLesson) {
      setActiveLesson(targetLesson.id);
    }

    if (canRestoreSavedLesson && savedView && savedLesson?.id === targetLesson?.id) {
      const allowedSections = new Set(["video", "notes", "qb", "quiz", "suggested"]);
      const allowedSubParts = new Set(["video", "examples", "quiz", "report"]);
      setSection(allowedSections.has(savedView.section) ? savedView.section : "video");
      setLessonSubPart(allowedSubParts.has(savedView.subPart) ? savedView.subPart : "video");
    } else if (targetLesson?.id && targetLesson.id !== activeLesson) {
      setSection("video");
      setLessonSubPart("video");
    }

    hasAutoNavigatedToLastUnlocked.current = true;
  }, [
    lessonsLoaded,
    lockedLessonsLoaded,
    lessons,
    activeLesson,
    getLastUnlockedLesson,
    lockedLessons,
  ]);

  useEffect(() => {
    if (!activeLesson) return;
    writeJourneyLastView({ lessonId: activeLesson, section, subPart: lessonSubPart, ts: Date.now() });
  }, [activeLesson, section, lessonSubPart]);

  const patchJourneyLessonQuizScores = useCallback((lessonId, patch) => {
    if (!lessonId || !patch) return;
    setQuizScores((prev) => {
      const cur = { ...(prev[lessonId] || {}) };
      if (patch.clearQuizReportDetails) {
        const next = { ...cur };
        delete next.lastResult;
        delete next.aiQuizReport;
        delete next.completedAt;
        next.retryPending = true;
        return { ...prev, [lessonId]: next };
      }
      const { clearQuizReportDetails: _ignored, ...restPatch } = patch;
      void _ignored;
      return { ...prev, [lessonId]: { ...cur, ...restPatch } };
    });
  }, []);

  const mergeAttemptIntoLocal = useCallback((lessonSlug, attempt) => {
    if (!lessonSlug || !attempt) return;
    setJourneyQuizAttempts((prev) => ({ ...prev, [lessonSlug]: attempt }));
  }, []);

  const persistJourneyQuizFull = useCallback(async (body) => {
    try {
      const res = await fetchInstance("/api/journey/quiz-attempt", "PUT", body);
      const att = res?.attempt;
      const slug = body.lessonSlug || body.lesson_slug;
      if (slug && att) mergeAttemptIntoLocal(slug, att);
    } catch (e) {
      console.error("Failed to persist journey quiz attempt:", e);
    }
  }, [mergeAttemptIntoLocal]);

  const persistJourneyQuizAi = useCallback(
    async (lessonSlug, aiQuizReport, _retryCount = 0) => {
      if (!lessonSlug) return;
      try {
        const res = await fetchInstance("/api/journey/quiz-attempt", "PUT", {
          partial: "ai",
          lessonSlug,
          aiQuizReport,
        });
        const att = res?.attempt;
        if (att) mergeAttemptIntoLocal(lessonSlug, att);
      } catch (e) {
        const status = Number(e?.status || e?.response?.status || 0);
        const detail = String(e?.body?.detail || e?.response?.data?.detail || "");
        const missingAttempt =
          status === 404 &&
          /No quiz attempt to attach AI report to/i.test(detail);

        // Race condition: AI report may arrive before full attempt row is persisted.
        // If we already have a local quiz summary, create the attempt row immediately with AI included.
        if (missingAttempt) {
          const localAttempt = journeyQuizAttempts?.[lessonSlug];
          const localScore = quizScores?.[lessonSlug];
          const score = Number(localAttempt?.score ?? localScore?.score);
          const total = Number(localAttempt?.total ?? localScore?.total);
          const percentage = Number(localAttempt?.percentage ?? localScore?.percentage);
          const lastResult = localAttempt?.lastResult ?? localScore?.lastResult;
          const perQuestionFeedback =
            localAttempt?.perQuestionFeedback ?? localScore?.perQuestionFeedback ?? {};

          if (lastResult && Number.isFinite(total) && total > 0) {
            try {
              const upsertRes = await fetchInstance("/api/journey/quiz-attempt", "PUT", {
                lessonSlug,
                score: Number.isFinite(score) ? score : lastResult?.score ?? 0,
                total,
                percentage: Number.isFinite(percentage)
                  ? percentage
                  : (100 * (Number.isFinite(score) ? score : 0)) / total,
                lastResult,
                perQuestionFeedback,
                aiQuizReport,
              });
              const att = upsertRes?.attempt;
              if (att) mergeAttemptIntoLocal(lessonSlug, att);
              return;
            } catch {
              // Fall through to bounded retries.
            }
          }

          if (_retryCount < 2) {
            window.setTimeout(() => {
              persistJourneyQuizAi(lessonSlug, aiQuizReport, _retryCount + 1);
            }, 700 + _retryCount * 500);
            return;
          }
        }
        if (!missingAttempt) {
          console.error("Failed to persist journey AI coach report:", e);
        }
      }
    },
    [mergeAttemptIntoLocal, journeyQuizAttempts, quizScores],
  );

  const deleteJourneyQuizAttemptRow = useCallback(async (lessonSlug) => {
    if (!lessonSlug) return;
    try {
      await fetchInstance(`/api/journey/quiz-attempt/${encodeURIComponent(lessonSlug)}`, "DELETE");
      setJourneyQuizAttempts((prev) => {
        const next = { ...prev };
        delete next[lessonSlug];
        return next;
      });
    } catch (e) {
      console.error("Failed to delete journey quiz attempt:", e);
    }
  }, []);

  const handleJourneyQuizRetryPersist = useCallback(
    async (lessonId) => {
      await deleteJourneyQuizAttemptRow(lessonId);
      patchJourneyLessonQuizScores(lessonId, { clearQuizReportDetails: true });
    },
    [deleteJourneyQuizAttemptRow, patchJourneyLessonQuizScores],
  );

  const handleQuizComplete = useCallback((lessonId, score, total, result) => {
    const percentage = total > 0 ? (score / total) * 100 : 0;

    setQuizScores((prev) => ({
      ...prev,
      [lessonId]: {
        ...(prev[lessonId] || {}),
        score,
        total,
        percentage,
        retryPending: false,
        ...(result ? { lastResult: result, perQuestionFeedback: result.perQuestionFeedback || {} } : {}),
      },
    }));

    if (percentage < 70) return;

    const idx = lessons.findIndex((l) => l.id === lessonId);
    if (idx === -1) return;

    setLockedLessons((prev) => {
      const updated = { ...prev };
      let nextActiveLesson = null;

      for (let i = idx + 1; i < lessons.length; i++) {
        const candidate = lessons[i];
        if (!isLessonActive(candidate)) {
          updated[candidate.id] = true;
          continue;
        }
        nextActiveLesson = candidate;
        break;
      }

      if (nextActiveLesson) {
        const wasLocked = prev[nextActiveLesson.id] !== false;
        updated[nextActiveLesson.id] = false;

        if (wasLocked) {
          setUnlockedLessonTitle(nextActiveLesson.title);
          setShowUnlockToast(true);
          setTimeout(() => setShowUnlockToast(false), 4000);
        }
      }

      return updated;
    });
  }, [lessons]);

  // Lesson click
  const handleSelectLesson = useCallback((lessonId /*, index */) => {
    const targetLesson = lessons.find((l) => l.id === lessonId);
    if (!targetLesson) return;

    if (!isLessonActive(targetLesson)) {
      emitJourneyAction("lesson.select.inactive", { targetLessonId: lessonId });
      setLockedModalMode("inactive");
      setLockedTargetLessonId(lessonId);
      setLockedModalOpen(true);
      return;
    }

    if (lockedLessons[lessonId]) {
      emitJourneyAction("lesson.select.locked", { targetLessonId: lessonId });
      setLockedModalMode("locked");
      setLockedTargetLessonId(lessonId);
      setLockedModalOpen(true);
      return;
    }

    emitJourneyAction("lesson.select", { targetLessonId: lessonId });
    setActiveLesson(lessonId);
    setSection("video");
    // Same-tick as lesson change: avoid one frame with previous step (e.g. report) on a lesson with no report.
    setLessonSubPart("video");
  }, [emitJourneyAction, lockedLessons, lessons]);

  const handleGoToQuizFromModal = () => {
    setLockedModalOpen(false);
    setLockedModalMode("locked");
    const lastUnlocked = getLastUnlockedLesson();
    if (lastUnlocked) {
      emitJourneyAction("modal.goto_quiz", { targetLessonId: lastUnlocked.id });
      if (lastUnlocked.id !== activeLesson) {
        pendingGuidedSubPartAfterLessonChangeRef.current = "quiz";
      }
      setActiveLesson(lastUnlocked.id);
      setLessonSubPart("quiz");
      setSection("quiz");
    }
  };

  // Reset All
  const reallyResetAll = () => {
    const executeReset = async () => {
      setShowResetAllModal(false);
      setQuizScores({});
      setJourneyQuizAttempts({});
      const locks = buildInitialLocks(lessons);
      setLockedLessons(locks);

      try {
        await fetchInstance("/api/journey/reset-all-progress", "POST", { locked_lessons: locks });
      } catch (error) {
        console.error("Failed to reset server journey progress:", error);
        saveProgress({ locked_lessons: locks, quiz_scores: {} });
      }

      try {
        const localKeys = Object.keys(localStorage || {});
        localKeys
          .filter((key) => key.startsWith("dlp_seen_questions_"))
          .forEach((key) => localStorage.removeItem(key));
      } catch {
        // no-op
      }
      try {
        sessionStorage.removeItem(JOURNEY_LAST_VIEW_KEY);
      } catch {
        // no-op
      }

      const firstActive = getFirstActiveLesson(lessons);
      setActiveLesson(firstActive?.id || lessons[0]?.id || "");
      setSection("video");
      setQuizResetKeys({});
    };

    executeReset();
  };

  const activeLessonScore = useMemo(
    () => (lesson ? quizScores[lesson.id] : null),
    [quizScores, lesson]
  );
  const lastUnlockedLesson = useMemo(() => getLastUnlockedLesson(), [getLastUnlockedLesson]);
  const lessonMergedCacheRef = useRef({ key: "", value: null });
  const activeLessonMergedProgress = useMemo(() => {
    if (!lesson?.id) {
      lessonMergedCacheRef.current = { key: "", value: null };
      return null;
    }
    const lid = lesson.id;
    const s = quizScores[lid] || {};
    const a = journeyQuizAttempts[lid];
    if (!a && !(Number(s.total) > 0)) {
      lessonMergedCacheRef.current = { key: `empty:${lid}`, value: null };
      return null;
    }
    const key = `${lid}|${JSON.stringify(s)}|${JSON.stringify(a ?? null)}`;
    const prev = lessonMergedCacheRef.current;
    if (prev.key === key && prev.value) return prev.value;
    const value = {
      ...s,
      ...a,
      lastResult: a?.lastResult ?? s.lastResult ?? null,
      perQuestionFeedback: a?.perQuestionFeedback ?? s.perQuestionFeedback,
      aiQuizReport: a?.aiQuizReport ?? s.aiQuizReport ?? null,
    };
    lessonMergedCacheRef.current = { key, value };
    return value;
  }, [lesson?.id, quizScores, journeyQuizAttempts]);

  const guidedSubParts = useMemo(() => {
    const lid = lesson?.id || "";
    const hasAttempt = Boolean(lid && journeyQuizAttempts[lid]?.lastResult);
    const hasQuizReport = Boolean(
      lid &&
        !quizScores[lid]?.retryPending &&
        (hasAttempt || (quizScores[lid] && Number(quizScores[lid].total) > 0)),
    );
    return [
      { key: "video", label: "Video" },
      { key: "examples", label: "Examples" },
      { key: "quiz", label: "Quiz" },
      {
        key: "report",
        label: "Quiz report",
        disabled: !hasQuizReport || journeyQuizLocked,
      },
    ];
  }, [journeyQuizLocked, lesson?.id, quizScores, journeyQuizAttempts]);
  // Lock only while the adaptive quiz is in progress (not on post-quiz report / review).
  const isQuizLockedAgent = journeyQuizLocked;
  const lockedTargetLesson = useMemo(
    () => lessons.find((l) => l.id === lockedTargetLessonId) || null,
    [lessons, lockedTargetLessonId]
  );

  useEffect(() => {
    if (isQuizLockedAgent && isControllerDrawerOpen) {
      setIsControllerDrawerOpen(false);
    }
  }, [isQuizLockedAgent, isControllerDrawerOpen]);

  /** Reset Learning Steps to Video when active lesson changes. */
  const prevActiveLessonForSubPartRef = useRef("");
  useEffect(() => {
    const prev = prevActiveLessonForSubPartRef.current;
    prevActiveLessonForSubPartRef.current = activeLesson;
    if (
      pendingReportRestoreLessonRef.current &&
      pendingReportRestoreLessonRef.current === activeLesson
    ) {
      setLessonSubPart("report");
      pendingReportRestoreLessonRef.current = "";
      return;
    }
    if (prev && prev !== activeLesson) {
      const forced = pendingGuidedSubPartAfterLessonChangeRef.current;
      if (forced) {
        pendingGuidedSubPartAfterLessonChangeRef.current = null;
        setLessonSubPart(forced);
      } else {
        setLessonSubPart("video");
      }
    }
  }, [activeLesson]);

  const handleMoveToNextLesson = useCallback(() => {
    const idx = lessons.findIndex((l) => l.id === activeLesson);
    if (idx === -1) return;
    for (let i = idx + 1; i < lessons.length; i++) {
      const candidate = lessons[i];
      if (isLessonActive(candidate) && !lockedLessons[candidate.id]) {
        setActiveLesson(candidate.id);
        setSection("video");
        setLessonSubPart("video");
        return;
      }
    }
  }, [activeLesson, lessons, lockedLessons]);

  if (!lesson) {
    return (
      <div className="page-wrapper">
        Loading journey...
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        background:
          "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 50%, #dee2e6 100%)",
      }}
    >
      {/* Mobile Sidebar Overlay */}
      {isMobile && sidebarOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.5)",
            zIndex: 1000,
            backdropFilter: "blur(2px)",
          }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      {!isMobile && (
        <div
          style={{
            width: "340px",
            flex: "0 0 340px",
            overflow: "hidden",
            position: "relative",
            height: "100vh",
          }}
        >
          <Sidebar
            lessons={lessons}
            activeLesson={activeLesson}
            locked={lockedLessons}
            scores={quizScores}
            onSelectLesson={handleSelectLesson}
            section={section}
            onSectionChange={(nextSection) => {
              emitJourneyAction("section.change", { nextSection });
              setSection(nextSection);
            }}
            guidedSubParts={guidedSubParts}
            activeGuidedSubPart={lessonSubPart}
            onGuidedSubPartChange={(partKey) => {
              emitJourneyAction("guided_subpart.change", { partKey });
              setLessonSubPart(partKey);
            }}
            onResetAll={() => setShowResetAllModal(true)}
            onClose={() => setSidebarOpen(false)}
            isMobile={isMobile}
            isNavigationLocked={isQuizLockedAgent}
          />
        </div>
      )}

      {/* Mobile Sidebar */}
      {isMobile && (
        <div
          style={{
            width: "320px",
            minWidth: "320px",
            position: "fixed",
            top: 0,
            left: 0,
            transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
            height: "100vh",
            zIndex: 1001,
            transition: "transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
            overflow: "hidden",
            willChange: "transform",
          }}
        >
          <Sidebar
            lessons={lessons}
            activeLesson={activeLesson}
            locked={lockedLessons}
            scores={quizScores}
            onSelectLesson={handleSelectLesson}
            section={section}
            onSectionChange={(nextSection) => {
              emitJourneyAction("section.change", { nextSection });
              setSection(nextSection);
            }}
            guidedSubParts={guidedSubParts}
            activeGuidedSubPart={lessonSubPart}
            onGuidedSubPartChange={(partKey) => {
              emitJourneyAction("guided_subpart.change", { partKey });
              setLessonSubPart(partKey);
            }}
            onResetAll={() => setShowResetAllModal(true)}
            onClose={() => setSidebarOpen(false)}
            isMobile={isMobile}
            isNavigationLocked={isQuizLockedAgent}
          />
        </div>
      )}

      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        {/* Header */}
        <div
          style={{
            padding: isMobile ? "10px 16px" : "12px 16px",
            borderBottom: "1px solid rgba(0,0,0,0.08)",
            background:
              "linear-gradient(135deg, #667eea 0%, #764ba2 60%, #f093fb 100%)",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 4px 12px rgba(102,126,234,0.25)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {isMobile && (
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                style={{
                  padding: "8px",
                  borderRadius: "6px",
                  background: "rgba(255,255,255,0.18)",
                  border: "1px solid rgba(255,255,255,0.4)",
                  cursor: "pointer",
                  color: "#fff",
                  fontSize: "16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {sidebarOpen ? "✕" : "☰"}
              </button>
            )}
            <button
              onClick={() => {
                if (!isQuizLockedAgent) navigate(backTo);
              }}
              disabled={isQuizLockedAgent}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                background: "rgba(255,255,255,0.18)",
                border: "1px solid rgba(255,255,255,0.4)",
                cursor: isQuizLockedAgent ? "not-allowed" : "pointer",
                color: "#fff",
                fontWeight: 600,
                fontSize: isMobile ? "14px" : "16px",
                opacity: isQuizLockedAgent ? 0.65 : 1,
              }}
            >
              ← Back
            </button>
          </div>
          <div style={{ textAlign: "center", flex: 1 }}>
            <div
              style={{
                fontSize: isMobile ? "16px" : "18px",
                fontWeight: 800,
                letterSpacing: "0.5px",
              }}
            >
              DELTA Journey
            </div>
            <div
              style={{
                fontSize: isMobile ? "10px" : "11px",
                opacity: 0.95,
                marginTop: 2,
              }}
            >
              {lesson.title} • {lesson.topic}
              {activeLessonScore &&
                ` • Quiz: ${activeLessonScore.score}/${activeLessonScore.total} (${Math.round(
                  activeLessonScore.percentage
                )}%)`}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              onClick={() => {
                if (!isQuizLockedAgent) setIsControllerDrawerOpen(true);
              }}
              disabled={isQuizLockedAgent}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                background: isQuizLockedAgent ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.18)",
                border: "1px solid rgba(255,255,255,0.4)",
                cursor: "pointer",
                color: "#fff",
                fontWeight: 600,
                fontSize: isMobile ? "14px" : "16px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                transition: "all 0.2s ease",
                opacity: isQuizLockedAgent ? 0.6 : 1,
              }}
              onMouseEnter={(e) => {
                if (isQuizLockedAgent) return;
                e.currentTarget.style.background = "rgba(255,255,255,0.28)";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                if (isQuizLockedAgent) return;
                e.currentTarget.style.background = "rgba(255,255,255,0.18)";
                e.currentTarget.style.transform = "translateY(0)";
              }}
              title={isQuizLockedAgent ? "AI is disabled during quiz step" : "Ask the AI Agent for help"}
            >
              <span style={{ fontSize: "18px" }}>🤖</span>
              {!isMobile && <span>{isQuizLockedAgent ? "AI Locked" : "Ask AI"}</span>}
            </button>
          </div>
        </div>

        {/* Main content */}
        <div style={{ flex: 1, overflow: "hidden" }}>
          <JourneyLessonOrchestrator
            key={lesson.id}
            lessonId={lesson.id}
            videoURL={VIDEO_URLS[lesson.id]?.videoURL}
            voiceGender={VIDEO_URLS[lesson.id]?.voiceGender || "male"}
            quizResetBase={quizResetKeys?.[lesson.id] || 0}
            onQuizComplete={handleQuizComplete}
            persistJourneyQuizFull={persistJourneyQuizFull}
            persistJourneyQuizAi={persistJourneyQuizAi}
            onJourneyQuizRetryPersist={handleJourneyQuizRetryPersist}
            onVideoTimeUpdate={setCurrentVideoTime}
            shouldPauseVideo={isControllerDrawerOpen}
            onMoveToNextLesson={handleMoveToNextLesson}
            onStageSectionChange={(nextSection) => {
              setSection(nextSection);
            }}
            requestedSubPart={lessonSubPart}
            onSubPartChanged={setLessonSubPart}
            onQuizLockChange={setJourneyQuizLocked}
            progressQuizSummary={activeLessonMergedProgress}
          />
        </div>
      </div>

      <LockedLessonModal
        open={lockedModalOpen}
        mode={lockedModalMode}
        targetLesson={lockedTargetLesson}
        unlockedLesson={lastUnlockedLesson}
        onClose={() => {
          setLockedModalOpen(false);
          setLockedModalMode("locked");
        }}
        onGoToQuiz={handleGoToQuizFromModal}
      />

      {/* Unlock toast */}
      {showUnlockToast && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            background:
              "linear-gradient(135deg, #28a745 0%, #20c997 100%)",
            color: "#fff",
            padding: "14px 20px",
            borderRadius: "12px",
            boxShadow: "0 8px 24px rgba(40,167,69,0.35)",
            zIndex: 10001,
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <div style={{ fontSize: "22px" }}>🎉</div>
          <div>
            <div
              style={{
                fontWeight: 700,
                fontSize: "15px",
                marginBottom: 2,
              }}
            >
              Lesson unlocked
            </div>
            <div style={{ fontSize: "13px" }}>
              {unlockedLessonTitle} is now available.
            </div>
          </div>
        </div>
      )}

      {/* Controller Drawer */}
      <ControllerDrawer
        isOpen={isControllerDrawerOpen}
        onClose={() => setIsControllerDrawerOpen(false)}
      />

      {/* Reset All modal */}
      {showResetAllModal && (
        <div
          onClick={() => setShowResetAllModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 10002,
            backdropFilter: "blur(4px)",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff",
              borderRadius: "16px",
              padding: "28px",
              maxWidth: "460px",
              width: "85%",
              boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "40px", marginBottom: "12px" }}>🧹</div>
            <h2
              style={{
                margin: 0,
                fontSize: "22px",
                fontWeight: 700,
                marginBottom: "8px",
              }}
            >
              Reset all progress?
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: "14px",
                color: "#6c757d",
                lineHeight: 1.6,
                marginBottom: "18px",
              }}
            >
              This will clear all quiz scores and lock every lesson again,
              except the very first one. This action cannot be undone.
            </p>
            <div
              style={{
                display: "flex",
                gap: "10px",
                justifyContent: "center",
              }}
            >
              <button
                onClick={() => setShowResetAllModal(false)}
                style={{
                  padding: "10px 18px",
                  borderRadius: "8px",
                  border: "1px solid rgba(33,37,41,0.2)",
                  background: "#fff",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>
              <button
                onClick={reallyResetAll}
                style={{
                  padding: "10px 18px",
                  borderRadius: "8px",
                  border: "none",
                  background:
                    "linear-gradient(135deg,#dc3545 0%,#c82333 100%)",
                  color: "#fff",
                  cursor: "pointer",
                  fontWeight: 600,
                  boxShadow: "0 2px 8px rgba(220,53,69,0.3)",
                }}
              >
                Yes, reset all progress
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
