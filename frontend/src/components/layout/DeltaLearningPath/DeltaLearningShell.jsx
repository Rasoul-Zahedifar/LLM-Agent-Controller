// frontend/src/components/layout/DeltaLearningPath/DeltaLearningShell.jsx
import React, { useState, useEffect, useCallback, useMemo, useContext } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import fetchInstance from '../../../api/fetchInstance';

import { LESSONS } from "./config/lessonConfig";
import { VIDEO_URLS } from "./config/videoConfig";
import { suggestedVideos } from "./config/suggestedVideoConfig";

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

  const [activeLesson, setActiveLesson] = useState(LESSONS[0].id);
  const [section, setSection] = useState("video");
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);

  const [quizScores, setQuizScores] = useState({});
  const [quizScoresLoaded, setQuizScoresLoaded] = useState(false);

  const [lockedLessons, setLockedLessons] = useState({});
  const [lockedLessonsLoaded, setLockedLessonsLoaded] = useState(false);

  const [quizResetKeys, setQuizResetKeys] = useState({});
  const [lockedModalOpen, setLockedModalOpen] = useState(false);
  const [lockedTargetLessonId, setLockedTargetLessonId] = useState(null);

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

  // Load journey progress from database
  useEffect(() => {
    const loadProgress = async () => {
      try {
        const response = await fetchInstance('/api/journey/progress');

        // Set quiz scores
        if (response.quiz_scores) {
          setQuizScores(response.quiz_scores);
        } else {
          setQuizScores({});
        }
        setQuizScoresLoaded(true);

        // Set locked lessons
        if (response.locked_lessons && Object.keys(response.locked_lessons).length > 0) {
          setLockedLessons(response.locked_lessons);
        } else {
          // For new users: only first lesson unlocked
          const locks = {};
          LESSONS.forEach((l, i) => {
            locks[l.id] = i === 0 ? false : true; // First lesson unlocked, others locked
          });
          setLockedLessons(locks);
          // Save initial state to database
          await saveProgress({ locked_lessons: locks, quiz_scores: {} });
        }
      } catch (error) {
        console.error('Failed to load progress:', error);
        // Fallback: first lesson unlocked, others locked
        setQuizScores({});
        setQuizScoresLoaded(true);
        const locks = {};
        LESSONS.forEach((l, i) => {
          locks[l.id] = i === 0 ? false : true;
        });
        setLockedLessons(locks);
      } finally {
        setLockedLessonsLoaded(true);
      }
    };

    loadProgress();
  }, []);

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
  const lesson = LESSONS.find((l) => l.id === activeLesson);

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
  }, [activeLesson, section, currentVideoTime]);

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

  const getLastUnlockedLesson = () => {
    let last = null;
    LESSONS.forEach((l) => {
      if (!lockedLessons[l.id]) last = l;
    });
    return last;
  };

  // Handle navigation to last unlocked lesson from notification
  useEffect(() => {
    if (searchParams.get("goto") === "last" && lockedLessonsLoaded) {
      const lastUnlocked = getLastUnlockedLesson();
      if (lastUnlocked) {
        // Make sure the lesson is not locked before navigating to it
        if (!lockedLessons[lastUnlocked.id]) {
          setActiveLesson(lastUnlocked.id);
          setSection("video");
          // Clean up URL
          navigate("/learning", { replace: true });
        } else {
          // If last unlocked is somehow locked, go to first lesson
          if (LESSONS.length > 0 && !lockedLessons[LESSONS[0].id]) {
            setActiveLesson(LESSONS[0].id);
            setSection("video");
            navigate("/learning", { replace: true });
          }
        }
      } else {
        // No unlocked lessons found, go to first lesson if available
        if (LESSONS.length > 0 && !lockedLessons[LESSONS[0].id]) {
          setActiveLesson(LESSONS[0].id);
          setSection("video");
          navigate("/learning", { replace: true });
        }
      }
    }
  }, [searchParams, lockedLessons, lockedLessonsLoaded]);

  const handleQuizComplete = useCallback((lessonId, score, total) => {
    const percentage = total > 0 ? (score / total) * 100 : 0;

    setQuizScores((prev) => ({
      ...prev,
      [lessonId]: { score, total, percentage },
    }));

    if (percentage >= 70) {
      const idx = LESSONS.findIndex((l) => l.id === lessonId);
      setLockedLessons((prev) => {
        const updated = { ...prev };

        // Unlock next lesson if exists
        if (idx >= 0 && idx < LESSONS.length - 1) {
          const next = LESSONS[idx + 1];
          const wasLocked = prev[next.id];
          updated[next.id] = false;
          if (wasLocked) {
            setUnlockedLessonTitle(next.title);
            setShowUnlockToast(true);
            setTimeout(() => setShowUnlockToast(false), 4000);
          }
        }

        return updated;
      });
    }
  }, []);

  // Reset a single lesson
  const handleQuizReset = (lessonId) => {
    const idx = LESSONS.findIndex((l) => l.id === lessonId);
    if (idx === -1) return;

    setQuizScores((prev) => {
      const n = { ...prev };
      delete n[lessonId];
      return n;
    });

    setLockedLessons((prev) => {
      const updated = { ...prev };
      // lock all later lessons again
      for (let i = idx + 1; i < LESSONS.length; i++) {
        updated[LESSONS[i].id] = true;
      }
      return updated;
    });

    setQuizResetKeys((prev) => ({
      ...prev,
      [lessonId]: (prev[lessonId] || 0) + 1,
    }));
  };

  // Lesson click
  const handleSelectLesson = useCallback((lessonId /*, index */) => {
    if (lockedLessons[lessonId]) {
      setLockedTargetLessonId(lessonId);
      setLockedModalOpen(true);
      return;
    }
    setActiveLesson(lessonId);
    setSection("video");
  }, [lockedLessons]);

  const handleGoToQuizFromModal = () => {
    setLockedModalOpen(false);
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
    const locks = {};
    LESSONS.forEach((l, i) => {
      locks[l.id] = i === 0 ? false : true;
    });
    setLockedLessons(locks);
    // Save reset state to database
    saveProgress({ locked_lessons: locks, quiz_scores: {} });
    setActiveLesson(LESSONS[0].id);
    setSection("video");
    setQuizResetKeys({});
  };

  const activeLessonScore = useMemo(() => quizScores[lesson.id], [quizScores, lesson.id]);
  const quizResetKey = useMemo(() => quizResetKeys[lesson.id] || 0, [quizResetKeys, lesson.id]);
  const lastUnlockedLesson = useMemo(() => getLastUnlockedLesson(), [lockedLessons]);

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
            lessons={LESSONS}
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
            lessons={LESSONS}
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
            lessonId={lesson.id}
            videoURL={VIDEO_URLS[lesson.id]?.videoURL}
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
        unlockedLesson={lastUnlockedLesson}
        onClose={() => setLockedModalOpen(false)}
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
