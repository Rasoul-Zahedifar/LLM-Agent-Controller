// frontend/src/components/layout/DeltaLearningPath/DeltaLearningShell.jsx
import React, { useState, useEffect, useCallback, useMemo, useContext, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import fetchInstance from '../../../api/fetchInstance';

import {
  LESSONS,
  fetchJourneyLessons,
  buildInitialLocks,
  buildLocksFromQuizScores,
  isLessonActive,
  getFirstActiveLesson,
} from "./config/lessonConfig";
import { VIDEO_URLS } from "./config/videoConfig";
import { suggestedVideos } from "./config/suggestedVideoConfig";
import { STORAGE_KEYS, DEFAULT_MALE_AVATAR, DEFAULT_FEMALE_AVATAR } from "../../../constants/constants";

import Sidebar from "./components/Sidebar";
import SectionRenderer from "./components/SectionRenderer";
import LockedLessonModal from "./components/LockedLessonModal";
import ControllerDrawer from "./components/ControllerDrawer";
import { PageDataContext } from "../../../PageDataContext";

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

  // Keep active lesson valid if lessons list changes.
  useEffect(() => {
    if (!lessons.length) return;
    const isCurrentLessonValid = lessons.some((l) => l.id === activeLesson);
    if (isCurrentLessonValid) return;

    const firstActiveLesson = getFirstActiveLesson(lessons);
    setActiveLesson(firstActiveLesson?.id || lessons[0].id);
    setSection("video");
  }, [lessons, activeLesson]);

  // Load journey progress from database once lessons are ready.
  useEffect(() => {
    if (!lessonsLoaded || lessons.length === 0) return;

    const loadProgress = async () => {
      try {
        const response = await fetchInstance('/api/journey/progress');
        const incomingQuizScores = response?.quiz_scores || {};
        const incomingLocks = response?.locked_lessons || {};

        // Set quiz scores
        setQuizScores(incomingQuizScores);
        setQuizScoresLoaded(true);

        // Always derive locks from quiz progression logic:
        // first active lesson unlocked, next lessons unlock only after >=70%.
        const computedLocks = buildLocksFromQuizScores(lessons, incomingQuizScores);
        setLockedLessons(computedLocks);

        const hasLockMismatch = lessons.some(
          (lesson) => Boolean(incomingLocks?.[lesson.id]) !== Boolean(computedLocks[lesson.id])
        );

        if (hasLockMismatch || Object.keys(incomingLocks).length === 0) {
          await saveProgress({
            locked_lessons: computedLocks,
            quiz_scores: incomingQuizScores,
          });
        }
      } catch (error) {
        console.error('Failed to load progress:', error);
        setQuizScores({});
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
  const lesson = useMemo(
    () => lessons.find((l) => l.id === activeLesson) || lessons[0] || null,
    [lessons, activeLesson]
  );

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

    const lastUnlocked = getLastUnlockedLesson();
    const firstActive = getFirstActiveLesson(lessons);
    const targetLesson = lastUnlocked || firstActive;

    if (targetLesson?.id && targetLesson.id !== activeLesson) {
      setActiveLesson(targetLesson.id);
      setSection("video");
    }

    hasAutoNavigatedToLastUnlocked.current = true;
  }, [
    lessonsLoaded,
    lockedLessonsLoaded,
    lessons,
    activeLesson,
    getLastUnlockedLesson,
  ]);

  const handleQuizComplete = useCallback((lessonId, score, total) => {
    const percentage = total > 0 ? (score / total) * 100 : 0;

    setQuizScores((prev) => ({
      ...prev,
      [lessonId]: { score, total, percentage },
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

  // Reset a single lesson
  const handleQuizReset = useCallback((lessonId) => {
    const idx = lessons.findIndex((l) => l.id === lessonId);
    if (idx === -1) return;

    setQuizScores((prev) => {
      const n = { ...prev };
      delete n[lessonId];
      return n;
    });

    setLockedLessons((prev) => {
      const updated = { ...prev };
      // lock all later active lessons again
      for (let i = idx + 1; i < lessons.length; i++) {
        const candidate = lessons[i];
        updated[candidate.id] = true;
      }
      return updated;
    });

    setQuizResetKeys((prev) => ({
      ...prev,
      [lessonId]: (prev[lessonId] || 0) + 1,
    }));
  }, [lessons]);

  // Lesson click
  const handleSelectLesson = useCallback((lessonId /*, index */) => {
    const targetLesson = lessons.find((l) => l.id === lessonId);
    if (!targetLesson) return;

    if (!isLessonActive(targetLesson)) {
      setLockedModalMode("inactive");
      setLockedTargetLessonId(lessonId);
      setLockedModalOpen(true);
      return;
    }

    if (lockedLessons[lessonId]) {
      setLockedModalMode("locked");
      setLockedTargetLessonId(lessonId);
      setLockedModalOpen(true);
      return;
    }

    setActiveLesson(lessonId);
    setSection("video");
  }, [lockedLessons, lessons]);

  const handleGoToQuizFromModal = () => {
    setLockedModalOpen(false);
    setLockedModalMode("locked");
    const lastUnlocked = getLastUnlockedLesson();
    if (lastUnlocked) {
      setActiveLesson(lastUnlocked.id);
      setSection("quiz");
    }
  };

  // Reset All
  const reallyResetAll = () => {
    setShowResetAllModal(false);
    setQuizScores({});
    const locks = buildInitialLocks(lessons);
    setLockedLessons(locks);
    // Save reset state to database
    saveProgress({ locked_lessons: locks, quiz_scores: {} });
    const firstActive = getFirstActiveLesson(lessons);
    setActiveLesson(firstActive?.id || lessons[0]?.id || "");
    setSection("video");
    setQuizResetKeys({});
  };

  const activeLessonScore = useMemo(
    () => (lesson ? quizScores[lesson.id] : null),
    [quizScores, lesson]
  );
  const lastUnlockedLesson = useMemo(() => getLastUnlockedLesson(), [getLastUnlockedLesson]);
  const lockedTargetLesson = useMemo(
    () => lessons.find((l) => l.id === lockedTargetLessonId) || null,
    [lessons, lockedTargetLessonId]
  );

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
            onSectionChange={setSection}
            onResetAll={() => setShowResetAllModal(true)}
            onClose={() => setSidebarOpen(false)}
            isMobile={isMobile}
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
            onSectionChange={setSection}
            onResetAll={() => setShowResetAllModal(true)}
            onClose={() => setSidebarOpen(false)}
            isMobile={isMobile}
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
              onClick={() => navigate(backTo)}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                background: "rgba(255,255,255,0.18)",
                border: "1px solid rgba(255,255,255,0.4)",
                cursor: "pointer",
                color: "#fff",
                fontWeight: 600,
                fontSize: isMobile ? "14px" : "16px",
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
              onClick={() => setIsControllerDrawerOpen(true)}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                background: "rgba(255,255,255,0.18)",
                border: "1px solid rgba(255,255,255,0.4)",
                cursor: "pointer",
                color: "#fff",
                fontWeight: 600,
                fontSize: isMobile ? "14px" : "16px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                transition: "all 0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.28)";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.18)";
                e.currentTarget.style.transform = "translateY(0)";
              }}
              title="Ask the AI Agent for help"
            >
              <span style={{ fontSize: "18px" }}>🤖</span>
              {!isMobile && <span>Ask AI</span>}
            </button>
          </div>
        </div>

        {/* Main content */}
        <div style={{ flex: 1, overflow: "hidden" }}>
          <SectionRenderer
            section={section}
            lessons={lessons}
            lessonId={lesson.id}
            videoURL={VIDEO_URLS[lesson.id]?.videoURL}
            voiceGender={VIDEO_URLS[lesson.id]?.voiceGender || "male"}
            suggested={suggestedVideos[lesson.id]}
            quizResetKeys={quizResetKeys}
            onQuizComplete={handleQuizComplete}
            onQuizReset={handleQuizReset}
            onVideoTimeUpdate={setCurrentVideoTime}
            shouldPauseVideo={isControllerDrawerOpen}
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
