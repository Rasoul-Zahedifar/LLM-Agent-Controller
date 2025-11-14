// frontend/src/components/layout/DeltaLearningPath.jsx
import React, { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import Notes from "../education/Notes";
import QuestionBank from "../education/QuestionBank";
import Quiz from "../education/Quiz";
import VideoPlayer from "../video/VideoPlayer";
import ackermannVideo from "../../assets/static/ackermann.mp4";
import polePlacementVideo from "../../assets/static/polePlacement.mp4";
import stepResponseVideo from "../../assets/static/stepResponse.mp4";
import { PageDataContext } from '../../PageDataContext';

/**
 * Guided shell with fixed navigation controls:
 * - Sidebar (3 lessons)
 * - Header with Back button
 * - Stage shows ONE section at a time (Video / Notes / QB / Quiz / Suggested)
 * - Each section renders its corresponding component (Video, Notes, etc.)
 */

// Lessons
const LESSONS = [
  { id: "ackermann",      title: "Ackermann's Formula",  topic: "State Feedback / Pole Placement" },
  { id: "pole-placement", title: "Pole Placement",       topic: "State Feedback / Design" },
  { id: "step-response",  title: "Step Response",        topic: "Time-Domain Analysis" },
];

// Video URLs for main videos
const video_urls = {
  "ackermann": {
    "videoURL": ackermannVideo
  },
  "pole-placement": {
    "videoURL": polePlacementVideo
  },
  "step-response": {
    "videoURL": stepResponseVideo
  }
};

// Suggested videos for each lesson
const suggestedVideos = {
  'ackermann': [
    { title: "State space feedback 4 - Ackermann's approach to pole placement", videoId: "0mI9So8fTdk" },
    { title: "L29C: Ackermann's Formula", videoId: "9x55qQkF4Hg" },
    { title: "Unit4_4-Pole Placement Using Ackermanns Formula Method", videoId: "28EDyyb96pQ" }
  ],
  'pole-placement': [
    { title: "What is Pole Placement (Full State Feedback) | State Space, Part 2", videoId: "FXSpHy8LvmY" },
    { title: "Pole Placement (Lectures on Control Systems)", videoId: "RBKesSfhA7o" },
    { title: "Controller Design Using Pole Placement", videoId: "LYWYxdPwBNI" }
  ],
  'step-response': [
    { title: "The Step Response | Control Systems in Practice", videoId: "USH75nuHV6w" },
    { title: "Step Response of a System", videoId: "virn3Nnwb3A" },
    { title: "Step Response | 1st Order System | CS | Control Systems", videoId: "PobJ0HdB71g" }
  ]
};

// Sections
const SECTION_KEYS = ["video", "notes", "qb", "quiz", "suggested"];
const SECTION_LABELS = {
  video: "Video",
  notes: "Notes",
  qb: "QuestionBank",
  quiz: "Quiz",
  suggested: "Suggested",
};

// SuggestedVideos component
const SuggestedVideos = ({ videos }) => {
  return (
    <div 
      className="suggested-videos-container"
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "24px",
        padding: "20px",
        width: "100%",
        minHeight: "100%",
      }}
    >
      {videos.map((video, index) => (
        <a
          key={index}
          href={`https://www.youtube.com/watch?v=${video.videoId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="suggested-video-card"
        >
          <img
            src={`https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`}
            alt={video.title}
            className="suggested-video-thumbnail"
          />
          <div className="suggested-video-overlay">
            <h3 className="suggested-video-title">{video.title}</h3>
            <p className="suggested-video-play">Watch on YouTube</p>
          </div>
        </a>
      ))}
    </div>
  );
};

// Components for each section
const VideoComponent = ({lesson_id}) => {
  const video = video_urls[lesson_id];
  
  if (!video) {
    return (
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "16px 24px",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          background: "rgba(255, 255, 255, 0.6)",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "#6c757d", fontSize: "16px" }}>No Video Found</p>
      </div>
    );
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        overflowY: "auto",
        padding: "24px 32px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(255, 255, 255, 0.4)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "65%",
          background: "#ffffff",
          border: "1px solid rgba(33, 37, 41, 0.12)",
          borderRadius: "12px",
          padding: "24px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <div style={{
          width: "100%",
          maxWidth: "100%",
          position: "relative",
        }}>
          <VideoPlayer videoURL={video.videoURL} />
        </div>
      </div>
    </div>
  );
};

const NotesComponent = ({lesson_id}) => (
  <div
      style={{
        width: "100%",
        height: "100%",
        overflowY: "auto",
        padding: "16px 24px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        background: "rgba(255, 255, 255, 0.4)",
      }}
    >
      {/* Notes content area */}
      <div
        style={{
          minHeight: "fit-content",
          background: "#ffffff",
          border: "1px solid rgba(33, 37, 41, 0.12)",
          borderRadius: "12px",
          padding: "20px 24px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)",
        }}
      >
        <Notes justShowContents course_slug={lesson_id} />
      </div>
    </div>
);

const QuestionBankComponent = ({lesson_id}) => (
  <div
      style={{
        width: "100%",
        height: "100%",
        overflowY: "auto",
        padding: "16px 24px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        background: "rgba(255, 255, 255, 0.4)",
      }}
    >
      {/* QuestionBank content area */}
      <div
        style={{
          minHeight: "fit-content",
          background: "#ffffff",
          border: "1px solid rgba(33, 37, 41, 0.12)",
          borderRadius: "12px",
          padding: "20px 24px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)",
        }}
      >
        <QuestionBank justShowContents course_slug={lesson_id} />
      </div>
    </div>
);

const QuizComponent = ({lesson_id, onQuizComplete, onQuizReset}) => {
  const [hasNotified, setHasNotified] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const quizContainerRef = React.useRef(null);
  const lastScoreRef = React.useRef(null);
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Monitor quiz score changes using MutationObserver and periodic checks
  useEffect(() => {
    if (!quizContainerRef.current || !onQuizComplete || hasNotified) return;

    const checkScore = () => {
      const scoreElement = quizContainerRef.current?.querySelector('.quiz-score');
      const submitButton = quizContainerRef.current?.querySelector('.quiz-submit');
      
      // Check if quiz is submitted
      if (submitButton && submitButton.disabled && submitButton.textContent?.includes('Submitted')) {
        setQuizSubmitted(true);
      }
      
      if (scoreElement && scoreElement.textContent) {
        const scoreText = scoreElement.textContent;
        const match = scoreText.match(/(\d+)\s*\/\s*(\d+)/);
        if (match) {
          const score = parseInt(match[1]);
          const total = parseInt(match[2]);
          const scoreKey = `${score}_${total}`;
          
          // Only notify if score changed and hasn't been notified
          if (score !== null && total > 0 && scoreKey !== lastScoreRef.current && !hasNotified) {
            lastScoreRef.current = scoreKey;
            setHasNotified(true);
            onQuizComplete(lesson_id, score, total);
          }
        }
      }
    };

    // Use MutationObserver to detect DOM changes
    const observer = new MutationObserver(checkScore);
    observer.observe(quizContainerRef.current, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['disabled'],
    });

    // Also check periodically in case MutationObserver misses it
    const interval = setInterval(checkScore, 500);

    return () => {
      observer.disconnect();
      clearInterval(interval);
    };
  }, [lesson_id, onQuizComplete, hasNotified]);

  // Reset notification when lesson changes
  useEffect(() => {
    setHasNotified(false);
    setQuizSubmitted(false);
    lastScoreRef.current = null;
  }, [lesson_id]);

  // Handle quiz reset
  const handleResetQuiz = () => {
    setShowResetModal(true);
  };

  const confirmReset = () => {
    // Reset all state
    setHasNotified(false);
    setQuizSubmitted(false);
    lastScoreRef.current = null;
    setShowResetModal(false);
    
    // Call parent reset handler which will:
    // 1. Remove score from localStorage
    // 2. Lock next lesson
    // 3. Force component remount by changing key
    if (onQuizReset) {
      onQuizReset(lesson_id);
    }
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        overflowY: "auto",
        padding: "16px 24px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        background: "rgba(255, 255, 255, 0.4)",
      }}
    >
      {/* Quiz content area */}
      <div
        ref={quizContainerRef}
        style={{
          minHeight: "fit-content",
          background: "#ffffff",
          border: "1px solid rgba(33, 37, 41, 0.12)",
          borderRadius: "12px",
          padding: "20px 24px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)",
          position: "relative",
        }}
      >
        {/* Reset Lesson Button - Always show at top */}
        <div style={{
          marginBottom: "20px",
          paddingBottom: "20px",
          borderBottom: "1px solid rgba(33, 37, 41, 0.1)",
          display: "flex",
          justifyContent: "flex-end",
        }}>
          <button
            onClick={handleResetQuiz}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              border: "1px solid rgba(220, 53, 69, 0.3)",
              background: "linear-gradient(135deg, #dc3545 0%, #c82333 100%)",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "13px",
              cursor: "pointer",
              transition: "all 0.2s ease",
              boxShadow: "0 2px 8px rgba(220, 53, 69, 0.2)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
            onMouseEnter={(e) => {
              e.target.style.background = "linear-gradient(135deg, #c82333 0%, #bd2130 100%)";
              e.target.style.boxShadow = "0 4px 12px rgba(220, 53, 69, 0.3)";
              e.target.style.transform = "translateY(-1px)";
            }}
            onMouseLeave={(e) => {
              e.target.style.background = "linear-gradient(135deg, #dc3545 0%, #c82333 100%)";
              e.target.style.boxShadow = "0 2px 8px rgba(220, 53, 69, 0.2)";
              e.target.style.transform = "translateY(0)";
            }}
          >
            <span>Reset Lesson</span>
          </button>
        </div>

        <Quiz justShowContents course_slug={lesson_id} />
      </div>

      {/* Reset Confirmation Modal */}
      {showResetModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 10000,
            backdropFilter: "blur(4px)",
          }}
          onClick={() => setShowResetModal(false)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              padding: "32px",
              maxWidth: "500px",
              width: "90%",
              boxShadow: "0 8px 32px rgba(0,0,0,0.2)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: "48px", textAlign: "center", marginBottom: "16px" }}>⚠️</div>
            <h2
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 700,
                color: "#212529",
                textAlign: "center",
                marginBottom: "12px",
              }}
            >
              Reset Quiz?
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: "16px",
                color: "#6c757d",
                lineHeight: "1.6",
                textAlign: "center",
                marginBottom: "24px",
              }}
            >
              Are you sure you want to reset this lesson? All your answers will be cleared, your score will be removed, and all lessons after this one will be locked again.
            </p>
            <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
              <button
                onClick={() => setShowResetModal(false)}
                style={{
                  padding: "12px 24px",
                  borderRadius: "8px",
                  border: "1px solid rgba(33, 37, 41, 0.2)",
                  background: "#ffffff",
                  color: "#212529",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = "#f8f9fa";
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = "#ffffff";
                }}
              >
                Cancel
              </button>
              <button
                onClick={confirmReset}
                style={{
                  padding: "12px 24px",
                  borderRadius: "8px",
                  border: "none",
                  background: "linear-gradient(135deg, #dc3545 0%, #c82333 100%)",
                  color: "#ffffff",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  boxShadow: "0 2px 8px rgba(220, 53, 69, 0.2)",
                }}
                onMouseEnter={(e) => {
                  e.target.style.boxShadow = "0 4px 12px rgba(220, 53, 69, 0.3)";
                  e.target.style.transform = "translateY(-2px)";
                }}
                onMouseLeave={(e) => {
                  e.target.style.boxShadow = "0 2px 8px rgba(220, 53, 69, 0.2)";
                  e.target.style.transform = "translateY(0)";
                }}
              >
                Yes, Reset Quiz
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SuggestedComponent = ({suggest_video}) => (
  <div
      style={{
        width: "100%",
        height: "100%",
        overflowY: "auto",
        padding: "32px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-start",
        alignItems: "center",
        background: "rgba(255, 255, 255, 0.4)",
        paddingTop: "80px",
      }}
    >
      {/* Suggested videos content area */}
      <div
        style={{
          width: "100%",
          maxWidth: "90%",
          background: "#ffffff",
          border: "1px solid rgba(33, 37, 41, 0.12)",
          borderRadius: "12px",
          padding: "40px 48px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "fit-content",
        }}
      >
        <SuggestedVideos videos={suggest_video} />
      </div>
    </div>
);

// Styles
const SHELL = {
  container: {
    width: "100vw",
    height: "100vh",
    background: "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 50%, #dee2e6 100%)",
    color: "#212529",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  },
  header: {
    padding: "12px 24px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottom: "none",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)",
    backgroundSize: "200% 200%",
    boxShadow: "0 4px 20px rgba(102, 126, 234, 0.25), 0 2px 8px rgba(118, 75, 162, 0.15)",
    minHeight: "64px",
    position: "relative",
    overflow: "hidden",
  },
  page: { flex: 1, display: "flex", overflow: "hidden" },
  sidebar: {
    width: 300,
    padding: "16px 12px",
    borderRight: "1px solid rgba(33, 37, 41, 0.1)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(248,249,250,0.98) 100%)",
    overflowY: "auto",
    boxShadow: "2px 0 8px rgba(0,0,0,0.03)",
  },
  contentWrap: { flex: 1, minWidth: 0, padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" },
  stage: { width: "100%", height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" },
  stageHeader: {
    padding: "12px 24px",
    borderBottom: "2px solid rgba(102, 126, 234, 0.1)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(248,249,250,0.98) 100%)",
    boxShadow: "0 2px 8px rgba(0,0,0,0.04), inset 0 -1px 0 rgba(102, 126, 234, 0.08)",
    minHeight: "56px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    position: "relative",
  },
  iframeWrap: { flex: 1, minHeight: 0 },
  iframe: { width: "100%", height: "100%", border: "none" },
};

const Button = ({ children, onClick, variant = "primary", disabled, style }) => {
  const varStyle =
    variant === "primary"
      ? { 
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          color: "#ffffff",
          border: "none",
          boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)",
        }
      : { 
          background: "rgba(255,255,255,0.9)",
          color: "#495057",
          border: "1px solid rgba(33, 37, 41, 0.15)",
          boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
        };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "8px 16px",
        borderRadius: 8,
        fontWeight: 600,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        transition: "all 0.2s ease",
        fontSize: "14px",
        ...varStyle,
        ...style,
      }}
      onMouseEnter={(e) => {
        if (!disabled && variant === "primary") {
          e.target.style.boxShadow = "0 6px 16px rgba(102, 126, 234, 0.4)";
          e.target.style.transform = "translateY(-1px)";
        } else if (!disabled) {
          e.target.style.boxShadow = "0 3px 8px rgba(0,0,0,0.1)";
          e.target.style.background = "rgba(255,255,255,1)";
        }
      }}
      onMouseLeave={(e) => {
        if (!disabled && variant === "primary") {
          e.target.style.boxShadow = "0 4px 12px rgba(102, 126, 234, 0.3)";
          e.target.style.transform = "translateY(0)";
        } else if (!disabled) {
          e.target.style.boxShadow = "0 2px 4px rgba(0,0,0,0.05)";
          e.target.style.background = "rgba(255,255,255,0.9)";
        }
      }}
    >
      {children}
    </button>
  );
};

// Locked Lesson Modal Component
const LockedLessonModal = ({ isOpen, onClose, previousLessonId, onGoToQuiz }) => {
  if (!isOpen) return null;

  const previousLesson = LESSONS.find((l) => l.id === previousLessonId);

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 10000,
        backdropFilter: "blur(4px)",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)",
          borderRadius: "16px",
          padding: "32px",
          maxWidth: "500px",
          width: "90%",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
          border: "1px solid rgba(102, 126, 234, 0.2)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <div
            style={{
              fontSize: "64px",
              marginBottom: "16px",
            }}
          >
            🔒
          </div>
          <h2
            style={{
              margin: 0,
              fontSize: "24px",
              fontWeight: 700,
              color: "#212529",
              marginBottom: "8px",
            }}
          >
            Lesson Locked
          </h2>
          <p
            style={{
              margin: 0,
              fontSize: "16px",
              color: "#6c757d",
              lineHeight: "1.6",
            }}
          >
            This lesson is currently locked. You need to complete the quiz of the previous lesson with a score of 70% or higher to unlock it.
          </p>
        </div>

        {previousLesson && (
          <div
            style={{
              background: "rgba(102, 126, 234, 0.1)",
              borderRadius: "12px",
              padding: "16px",
              marginBottom: "24px",
              border: "1px solid rgba(102, 126, 234, 0.2)",
            }}
          >
            <div
              style={{
                fontSize: "14px",
                fontWeight: 600,
                color: "#667eea",
                marginBottom: "8px",
              }}
            >
              Previous Lesson:
            </div>
            <div
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "#212529",
              }}
            >
              {previousLesson.title}
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
          <button
            onClick={onClose}
            style={{
              padding: "12px 24px",
              borderRadius: "8px",
              border: "1px solid rgba(33, 37, 41, 0.2)",
              background: "rgba(255, 255, 255, 0.9)",
              color: "#495057",
              fontWeight: 600,
              fontSize: "14px",
              cursor: "pointer",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.target.style.background = "rgba(248, 249, 250, 1)";
            }}
            onMouseLeave={(e) => {
              e.target.style.background = "rgba(255, 255, 255, 0.9)";
            }}
          >
            Close
          </button>
          <button
            onClick={onGoToQuiz}
            style={{
              padding: "12px 24px",
              borderRadius: "8px",
              border: "none",
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "14px",
              cursor: "pointer",
              transition: "all 0.2s ease",
              boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)",
            }}
            onMouseEnter={(e) => {
              e.target.style.boxShadow = "0 6px 16px rgba(102, 126, 234, 0.4)";
              e.target.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
              e.target.style.boxShadow = "0 4px 12px rgba(102, 126, 234, 0.3)";
              e.target.style.transform = "translateY(0)";
            }}
          >
            Go to Quiz
          </button>
        </div>
      </div>
    </div>
  );
};

export default function DeltaLearningShell({ backTo = "/" }) {
  const navigate = useNavigate();

  const [activeLessonId, setActiveLessonId] = useState(LESSONS[0].id);
  const [sectionKey, setSectionKey] = useState("video");
  const [hoveredLessonId, setHoveredLessonId] = useState(null);

  // Add this line here - after the state declarations
  const pageDataContext = useContext(PageDataContext);

  // Initialize quiz scores from localStorage
  const [quizScores, setQuizScores] = useState(() => {
    const saved = localStorage.getItem('deltaLearningQuizScores');
    return saved ? JSON.parse(saved) : {};
  });

  // Initialize locked lessons based on quiz scores
  const [lockedLessons, setLockedLessons] = useState(() => {
    const savedLocks = localStorage.getItem('deltaLearningLockedLessons');
    if (savedLocks) {
      return JSON.parse(savedLocks);
    }
    // Calculate locks based on quiz scores
    const locks = {};
    LESSONS.forEach((lesson, index) => {
      if (index === 0) {
        locks[lesson.id] = false; // First lesson always unlocked
      } else {
        const prevLesson = LESSONS[index - 1];
        const saved = localStorage.getItem('deltaLearningQuizScores');
        const scores = saved ? JSON.parse(saved) : {};
        const prevScore = scores[prevLesson.id];
        // Unlock if previous lesson score >= 70%
        locks[lesson.id] = !(prevScore && prevScore.percentage >= 70);
      }
    });
    return locks;
  });
  const [showLockedModal, setShowLockedModal] = useState(false);
  const [lockedLessonId, setLockedLessonId] = useState(null);
  const [showUnlockToast, setShowUnlockToast] = useState(false);
  const [unlockedLessonTitle, setUnlockedLessonTitle] = useState("");
  const [quizResetKeys, setQuizResetKeys] = useState({});
  const [showResetModal, setShowResetModal] = useState(false);

  // Save quiz scores and locked lessons to localStorage
  useEffect(() => {
    localStorage.setItem('deltaLearningQuizScores', JSON.stringify(quizScores));
    localStorage.setItem('deltaLearningLockedLessons', JSON.stringify(lockedLessons));
  }, [quizScores, lockedLessons]);

  useEffect(() => {
    // Reset section to video when lesson changes (only if not locked)
    if (activeLessonId && !lockedLessons[activeLessonId]) {
      setSectionKey("video");
    }
    // Reset hover state when active lesson changes
    setHoveredLessonId(null);
  }, [activeLessonId]); // Only depend on activeLessonId

  const lesson = LESSONS.find((l) => l.id === activeLessonId);

  // Quiz completion handler
  const handleQuizComplete = (lessonId, score, total) => {
    const percentage = total > 0 ? (score / total) * 100 : 0;
    const threshold = 70; // 70% threshold

    // Save quiz score
    setQuizScores((prev) => ({
      ...prev,
      [lessonId]: { score, total, percentage },
    }));

    // Unlock next lesson if score is above threshold
    if (percentage >= threshold) {
      const currentIndex = LESSONS.findIndex((l) => l.id === lessonId);
      if (currentIndex >= 0 && currentIndex < LESSONS.length - 1) {
        const nextLesson = LESSONS[currentIndex + 1];
        const wasLocked = lockedLessons[nextLesson.id];
        setLockedLessons((prev) => ({
          ...prev,
          [nextLesson.id]: false,
        }));
        
        // Show unlock toast if lesson was previously locked
        if (wasLocked) {
          setUnlockedLessonTitle(nextLesson.title);
          setShowUnlockToast(true);
          setTimeout(() => {
            setShowUnlockToast(false);
          }, 5000);
        }
      }
    }
  };

// Quiz reset handler
const handleQuizReset = (lessonId) => {
  // Remove quiz score from state and localStorage for this lesson
  const currentIndex = LESSONS.findIndex((l) => l.id === lessonId);
  
  setQuizScores((prev) => {
    const newScores = { ...prev };
    // Remove score for this lesson
    delete newScores[lessonId];
    // Also remove scores for ALL lessons after this one
    if (currentIndex >= 0 && currentIndex < LESSONS.length - 1) {
      for (let i = currentIndex + 1; i < LESSONS.length; i++) {
        delete newScores[LESSONS[i].id];
      }
    }
    return newScores;
  });

  // Lock ALL lessons after the reset lesson
  if (currentIndex >= 0 && currentIndex < LESSONS.length - 1) {
    const lessonsToLock = {};
    // Lock all lessons after the current one
    for (let i = currentIndex + 1; i < LESSONS.length; i++) {
      lessonsToLock[LESSONS[i].id] = true;
    }
    setLockedLessons((prev) => ({
      ...prev,
      ...lessonsToLock,
    }));
  }

  // Clear answers from PageDataContext for all lessons after this one
  // This will reset all quiz answers for subsequent lessons
  if (currentIndex >= 0 && currentIndex < LESSONS.length - 1) {
    const updatedPageData = { ...pageDataContext.pageData };
    for (let i = currentIndex + 1; i < LESSONS.length; i++) {
      // Remove any stored answers for subsequent lessons
      if (updatedPageData[LESSONS[i].id]) {
        delete updatedPageData[LESSONS[i].id];
      }
    }
    pageDataContext.setPageData(updatedPageData);
  }

  // Force quiz component to remount by changing its key
  setQuizResetKeys((prev) => ({
    ...prev,
    [lessonId]: (prev[lessonId] || 0) + 1,
  }));
};

  // Handle lesson click
  const handleLessonClick = (lessonId) => {
    if (lockedLessons[lessonId]) {
      // Find previous lesson
      const currentIndex = LESSONS.findIndex((l) => l.id === lessonId);
      const previousLesson = currentIndex > 0 ? LESSONS[currentIndex - 1] : null;
      setLockedLessonId(previousLesson ? previousLesson.id : null);
      setShowLockedModal(true);
      // Don't change activeLessonId if locked
      return;
    }
    // Only set active lesson if not locked
    setActiveLessonId(lessonId);
  };

  // Handle go to quiz from modal
  const handleGoToQuiz = () => {
    setShowLockedModal(false);
    if (lockedLessonId) {
      const previousLessonIndex = LESSONS.findIndex((l) => l.id === lockedLessonId);
      if (previousLessonIndex >= 0) {
        setActiveLessonId(lockedLessonId);
        setSectionKey("quiz");
      }
    }
  };

  // Handle full reset - clear all progress
  const handleFullReset = () => {
    // Clear all quiz scores
    setQuizScores({});
    localStorage.removeItem('deltaLearningQuizScores');

    // Lock all lessons except first
    const newLocks = {};
    LESSONS.forEach((lesson, index) => {
      newLocks[lesson.id] = index !== 0; // Lock all except first
    });
    setLockedLessons(newLocks);
    localStorage.setItem('deltaLearningLockedLessons', JSON.stringify(newLocks));

    // Reset quiz reset keys
    setQuizResetKeys({});

    // Go back to first lesson and video section
    setActiveLessonId(LESSONS[0].id);
    setSectionKey("video");

    // Close modal
    setShowResetModal(false);
  };

  // Check if there's any progress to reset (any unlocked lessons beyond first)
  const hasProgress = Object.keys(quizScores).length > 0 || LESSONS.slice(1).some(lesson => !lockedLessons[lesson.id]);

  // Re-typeset MathJax when section becomes visible
  useEffect(() => {
    if (window.MathJax && window.MathJax.typesetPromise) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(() => {
        window.MathJax.typesetPromise().catch(err => {
          console.error('MathJax typeset error:', err);
        });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [sectionKey, activeLessonId]);

  // Render all sections but only show the active one (to preserve state)
  const renderAllSections = () => {
    // Show locked message if lesson is locked
    if (lockedLessons[lesson.id]) {
      const currentIndex = LESSONS.findIndex((l) => l.id === lesson.id);
      const previousLesson = currentIndex > 0 ? LESSONS[currentIndex - 1] : null;
      
      return (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            padding: "40px",
            background: "rgba(255, 255, 255, 0.4)",
          }}
        >
          <div
            style={{
              textAlign: "center",
              background: "#ffffff",
              borderRadius: "16px",
              padding: "40px",
              maxWidth: "500px",
              boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
              border: "1px solid rgba(102, 126, 234, 0.2)",
            }}
          >
            <div style={{ fontSize: "64px", marginBottom: "20px" }}>🔒</div>
            <h2
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 700,
                color: "#212529",
                marginBottom: "12px",
              }}
            >
              Lesson Locked
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: "16px",
                color: "#6c757d",
                lineHeight: "1.6",
                marginBottom: "24px",
              }}
            >
              This lesson is currently locked. Complete the quiz of the previous lesson with a score of 70% or higher to unlock this lesson.
            </p>
            {previousLesson && (
              <button
                onClick={() => {
                  setActiveLessonId(previousLesson.id);
                  setSectionKey("quiz");
                }}
                style={{
                  padding: "12px 24px",
                  borderRadius: "8px",
                  border: "none",
                  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                  color: "#ffffff",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)",
                }}
                onMouseEnter={(e) => {
                  e.target.style.boxShadow = "0 6px 16px rgba(102, 126, 234, 0.4)";
                  e.target.style.transform = "translateY(-2px)";
                }}
                onMouseLeave={(e) => {
                  e.target.style.boxShadow = "0 4px 12px rgba(102, 126, 234, 0.3)";
                  e.target.style.transform = "translateY(0)";
                }}
              >
                Go to {previousLesson.title} Quiz
              </button>
            )}
          </div>
        </div>
      );
    }

    // Render all sections for all lessons but only show the active one
    // Using visibility and position to preserve layout and allow MathJax to render
    // This preserves state across both section and lesson changes
    return (
      <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
        {LESSONS.map((l) => {
          const isCurrentLesson = l.id === lesson.id;
          return (
            <React.Fragment key={l.id}>
              <div 
                key={`${l.id}-video`}
                style={{ 
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  visibility: (isCurrentLesson && sectionKey === "video") ? "visible" : "hidden",
                  opacity: (isCurrentLesson && sectionKey === "video") ? 1 : 0,
                  pointerEvents: (isCurrentLesson && sectionKey === "video") ? "auto" : "none",
                  overflowY: "auto",
                  transition: "opacity 0.3s ease-in-out, visibility 0.3s ease-in-out",
                  willChange: "opacity",
                }}
              >
                <VideoComponent lesson_id={l.id} />
              </div>
              <div 
                key={`${l.id}-notes`}
                style={{ 
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  visibility: (isCurrentLesson && sectionKey === "notes") ? "visible" : "hidden",
                  opacity: (isCurrentLesson && sectionKey === "notes") ? 1 : 0,
                  pointerEvents: (isCurrentLesson && sectionKey === "notes") ? "auto" : "none",
                  overflowY: "auto",
                  transition: "opacity 0.3s ease-in-out, visibility 0.3s ease-in-out",
                  willChange: "opacity",
                }}
              >
                <NotesComponent lesson_id={l.id} />
              </div>
              <div 
                key={`${l.id}-qb`}
                style={{ 
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  visibility: (isCurrentLesson && sectionKey === "qb") ? "visible" : "hidden",
                  opacity: (isCurrentLesson && sectionKey === "qb") ? 1 : 0,
                  pointerEvents: (isCurrentLesson && sectionKey === "qb") ? "auto" : "none",
                  overflowY: "auto",
                  transition: "opacity 0.3s ease-in-out, visibility 0.3s ease-in-out",
                  willChange: "opacity",
                }}
              >
                <QuestionBankComponent lesson_id={l.id} />
              </div>
              <div 
                key={`${l.id}-quiz`}
                style={{ 
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  visibility: (isCurrentLesson && sectionKey === "quiz") ? "visible" : "hidden",
                  opacity: (isCurrentLesson && sectionKey === "quiz") ? 1 : 0,
                  pointerEvents: (isCurrentLesson && sectionKey === "quiz") ? "auto" : "none",
                  overflowY: "auto",
                  transition: "opacity 0.3s ease-in-out, visibility 0.3s ease-in-out",
                  willChange: "opacity",
                }}
              >
                <QuizComponent 
                  key={`${l.id}-quiz-${quizResetKeys[l.id] || 0}`}
                  lesson_id={l.id} 
                  onQuizComplete={handleQuizComplete}
                  onQuizReset={handleQuizReset}
                />
              </div>
              <div 
                key={`${l.id}-suggested`}
                style={{ 
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  visibility: (isCurrentLesson && sectionKey === "suggested") ? "visible" : "hidden",
                  opacity: (isCurrentLesson && sectionKey === "suggested") ? 1 : 0,
                  pointerEvents: (isCurrentLesson && sectionKey === "suggested") ? "auto" : "none",
                  overflowY: "auto",
                  transition: "opacity 0.3s ease-in-out, visibility 0.3s ease-in-out",
                  willChange: "opacity",
                }}
              >
                <SuggestedComponent suggest_video={suggestedVideos[l.id] || []} />
              </div>
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  return (
    <div style={SHELL.container}>
      {/* Header */}
      <div style={SHELL.header}>
        {/* Decorative background pattern */}
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "radial-gradient(circle at 20% 50%, rgba(255,255,255,0.1) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.08) 0%, transparent 50%)",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute",
          top: "-50%",
          right: "-10%",
          width: "300px",
          height: "300px",
          background: "radial-gradient(circle, rgba(255,255,255,0.15) 0%, transparent 70%)",
          borderRadius: "50%",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute",
          bottom: "-30%",
          left: "-5%",
          width: "200px",
          height: "200px",
          background: "radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%)",
          borderRadius: "50%",
          pointerEvents: "none",
        }} />

        {/* Content */}
        <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: "16px" }}>
          <button
            onClick={() => navigate(backTo)}
            style={{
              padding: "10px 18px",
              borderRadius: "10px",
              background: "rgba(255, 255, 255, 0.25)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255, 255, 255, 0.3)",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "14px",
              cursor: "pointer",
              transition: "all 0.3s ease",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
            onMouseEnter={(e) => {
              e.target.style.background = "rgba(255, 255, 255, 0.35)";
              e.target.style.transform = "translateX(-2px)";
              e.target.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
            }}
            onMouseLeave={(e) => {
              e.target.style.background = "rgba(255, 255, 255, 0.25)";
              e.target.style.transform = "translateX(0)";
              e.target.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
            }}
          >
            <span style={{ fontSize: "16px" }}>←</span>
            <span>Back</span>
          </button>
          
          {/* Reset Progress Button - Only show if there's progress */}
          {hasProgress && (
            <button
              onClick={() => setShowResetModal(true)}
              style={{
                padding: "10px 18px",
                borderRadius: "10px",
                background: "rgba(220, 53, 69, 0.4)",
                backdropFilter: "blur(10px)",
                border: "1px solid rgba(220, 53, 69, 0.6)",
                color: "#ffffff",
                fontWeight: 600,
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.3s ease",
                boxShadow: "0 2px 8px rgba(220, 53, 69, 0.4)",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
              onMouseEnter={(e) => {
                e.target.style.background = "rgba(220, 53, 69, 0.5)";
                e.target.style.transform = "translateX(-2px)";
                e.target.style.boxShadow = "0 4px 12px rgba(220, 53, 69, 0.5)";
              }}
              onMouseLeave={(e) => {
                e.target.style.background = "rgba(220, 53, 69, 0.4)";
                e.target.style.transform = "translateX(0)";
                e.target.style.boxShadow = "0 2px 8px rgba(220, 53, 69, 0.4)";
              }}
            >
              <span>Reset Progress</span>
            </button>
          )}
        </div>

        <div style={{ position: "relative", zIndex: 1, textAlign: "center", flex: 1 }}>
          <div style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "12px",
            background: "rgba(255, 255, 255, 0.15)",
            backdropFilter: "blur(10px)",
            padding: "8px 20px",
            borderRadius: "12px",
            border: "1px solid rgba(255, 255, 255, 0.2)",
            boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
          }}>
            <div style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              background: "rgba(255, 255, 255, 0.8)",
              boxShadow: "0 0 10px rgba(255,255,255,0.5)",
            }} />
            <h2 style={{
              margin: 0,
              fontSize: "20px",
              fontWeight: 800,
              color: "#ffffff",
              textShadow: "0 2px 10px rgba(0,0,0,0.2)",
              letterSpacing: "0.5px",
            }}>
              DELTA Journey
            </h2>
            <div style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              background: "rgba(255, 255, 255, 0.8)",
              boxShadow: "0 0 10px rgba(255,255,255,0.5)",
            }} />
          </div>
          <div style={{
            fontSize: "12px",
            color: "rgba(255, 255, 255, 0.95)",
            marginTop: "8px",
            fontWeight: 500,
            textShadow: "0 1px 4px rgba(0,0,0,0.2)",
            letterSpacing: "0.3px",
          }}>
            {SECTION_LABELS[sectionKey]} • {lesson.topic}
          </div>
        </div>

        <div style={{ position: "relative", zIndex: 1, width: "120px" }} /> {/* spacer */}
      </div>

      {/* Page */}
      <div style={SHELL.page}>
        {/* Sidebar */}
        <aside style={SHELL.sidebar}>
          <div style={{ fontWeight: 700, marginBottom: 12, fontSize: "13px", color: "#495057", textTransform: "uppercase", letterSpacing: "0.5px" }}>Lessons</div>
          {LESSONS.map((l) => {
            const isActive = l.id === activeLessonId;
            const isLocked = lockedLessons[l.id];
            const quizScore = quizScores[l.id];
            const isHovered = hoveredLessonId === l.id && !isActive && !isLocked;
            
            return (
              <div key={l.id} style={{ marginBottom: 8 }}>
                <button
                  onClick={() => {
                    setHoveredLessonId(null); // Reset hover state on click
                    handleLessonClick(l.id);
                  }}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "12px 14px",
                    borderRadius: 8,
                    background: isLocked
                      ? "rgba(108, 117, 125, 0.08)"
                      : isActive 
                        ? "linear-gradient(135deg, rgba(102, 126, 234, 0.15) 0%, rgba(118, 75, 162, 0.15) 100%)"
                        : isHovered
                          ? "rgba(248, 249, 250, 1)"
                          : "rgba(255,255,255,0.8)",
                    border: isLocked
                      ? "1px solid rgba(108, 117, 125, 0.2)"
                      : isActive 
                        ? "1px solid rgba(102, 126, 234, 0.3)"
                        : "1px solid rgba(33, 37, 41, 0.1)",
                    color: isLocked ? "#adb5bd" : isActive ? "#495057" : "#6c757d",
                    cursor: isLocked ? "not-allowed" : "pointer",
                    transition: "all 0.2s ease",
                    boxShadow: isLocked 
                      ? "0 1px 2px rgba(0,0,0,0.05)"
                      : isActive 
                        ? "0 2px 8px rgba(102, 126, 234, 0.15)" 
                        : isHovered
                          ? "0 2px 4px rgba(0,0,0,0.08)"
                          : "0 1px 2px rgba(0,0,0,0.05)",
                    opacity: isLocked ? 0.7 : 1,
                    position: "relative",
                  }}
                  onMouseEnter={() => {
                    if (!isActive && !isLocked) {
                      setHoveredLessonId(l.id);
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredLessonId(null);
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ 
                        fontSize: "14px", 
                        fontWeight: 600, 
                        color: isLocked ? "#adb5bd" : "#212529",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}>
                        {isLocked && <span style={{ fontSize: "16px" }}>🔒</span>}
                        {l.title}
                      </div>
                      <div style={{ fontSize: "11px", color: isLocked ? "#adb5bd" : "#6c757d", marginTop: "2px" }}>
                        {l.topic}
                      </div>
                      {quizScore && !isLocked && (
                        <div style={{ 
                          fontSize: "10px", 
                          color: quizScore.percentage >= 70 ? "#28a745" : "#ffc107",
                          marginTop: "4px",
                          fontWeight: 600,
                        }}>
                          Quiz: {quizScore.score}/{quizScore.total} ({Math.round(quizScore.percentage)}%)
                        </div>
                      )}
                    </div>
                    <div style={{ fontSize: "16px", color: isLocked ? "#adb5bd" : isActive ? "#667eea" : "#adb5bd" }}>
                      {isLocked ? "🔒" : isActive ? "●" : "○"}
                    </div>
                  </div>
                </button>
              </div>
            );
          })}

          <div style={{ height: 20, borderTop: "1px solid rgba(33, 37, 41, 0.1)", marginTop: "8px", paddingTop: "16px" }} />
          <div style={{ fontWeight: 700, marginBottom: 12, fontSize: "13px", color: "#495057", textTransform: "uppercase", letterSpacing: "0.5px" }}>Sections</div>
          <div style={{ display: "grid", gap: 8 }}>
            {SECTION_KEYS.map((key) => {
              const isActive = key === sectionKey;
              const isLessonLocked = lockedLessons[lesson.id];
              return (
                <button
                  key={key}
                  onClick={() => {
                    if (isLessonLocked) {
                      const currentIndex = LESSONS.findIndex((l) => l.id === lesson.id);
                      const previousLesson = currentIndex > 0 ? LESSONS[currentIndex - 1] : null;
                      setLockedLessonId(previousLesson ? previousLesson.id : null);
                      setShowLockedModal(true);
                    } else {
                      setSectionKey(key);
                    }
                  }}
                  disabled={isLessonLocked}
                  style={{
                    textAlign: "left",
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: isLessonLocked
                      ? "rgba(108, 117, 125, 0.08)"
                      : isActive 
                        ? "linear-gradient(135deg, rgba(102, 126, 234, 0.15) 0%, rgba(118, 75, 162, 0.15) 100%)"
                        : "rgba(255,255,255,0.8)",
                    border: isLessonLocked
                      ? "1px solid rgba(108, 117, 125, 0.2)"
                      : isActive 
                        ? "1px solid rgba(102, 126, 234, 0.3)"
                        : "1px solid rgba(33, 37, 41, 0.1)",
                    color: isLessonLocked ? "#adb5bd" : isActive ? "#495057" : "#6c757d",
                    cursor: isLessonLocked ? "not-allowed" : "pointer",
                    fontSize: "13px",
                    fontWeight: isActive ? 600 : 500,
                    transition: "all 0.2s ease",
                    boxShadow: isLessonLocked
                      ? "0 1px 2px rgba(0,0,0,0.05)"
                      : isActive ? "0 2px 8px rgba(102, 126, 234, 0.15)" : "0 1px 2px rgba(0,0,0,0.05)",
                    opacity: isLessonLocked ? 0.6 : 1,
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive && !isLessonLocked) {
                      e.target.style.background = "rgba(248, 249, 250, 1)";
                      e.target.style.boxShadow = "0 2px 4px rgba(0,0,0,0.08)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive && !isLessonLocked) {
                      e.target.style.background = "rgba(255,255,255,0.8)";
                      e.target.style.boxShadow = "0 1px 2px rgba(0,0,0,0.05)";
                    }
                  }}
                >
                  {isLessonLocked && "🔒 "}
                  {SECTION_LABELS[key]}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Stage: full-bleed section view */}
        <main style={SHELL.contentWrap}>
          <div style={SHELL.stage}>
            {/* Header with title and navigation buttons */}
            <div style={SHELL.stageHeader}>
              {/* Decorative accent line */}
              <div style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: "4px",
                background: "linear-gradient(180deg, #667eea 0%, #764ba2 100%)",
                borderRadius: "0 4px 4px 0",
              }} />
              
              {/* Left side: Title */}
              <div style={{ flex: 1, minWidth: 0, paddingLeft: "8px" }}>
                <div style={{
                  fontSize: "10px",
                  textTransform: "uppercase",
                  letterSpacing: "1.5px",
                  color: "#667eea",
                  fontWeight: 700,
                  marginBottom: "4px",
                }}>
                  {lesson.topic}
                </div>
                <h3 style={{
                  margin: 0,
                  fontWeight: 700,
                  fontSize: "18px",
                  color: "#212529",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}>
                  <span style={{
                    display: "inline-block",
                    width: "6px",
                    height: "6px",
                    borderRadius: "50%",
                    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                    boxShadow: "0 0 8px rgba(102, 126, 234, 0.4)",
                  }} />
                  {lesson.title} — {SECTION_LABELS[sectionKey]}
                </h3>
              </div>

              {/* Right side: Navigation arrows */}
              <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <button
                  onClick={() =>
                    setSectionKey((prev) => {
                      const idx = SECTION_KEYS.indexOf(prev);
                      return SECTION_KEYS[Math.max(0, idx - 1)];
                    })
                  }
                  disabled={sectionKey === "video"}
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "10px",
                    border: sectionKey === "video"
                      ? "1px solid rgba(33, 37, 41, 0.1)"
                      : "1px solid rgba(102, 126, 234, 0.2)",
                    background: sectionKey === "video"
                      ? "rgba(108, 117, 125, 0.08)"
                      : "linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)",
                    color: sectionKey === "video" ? "#adb5bd" : "#667eea",
                    cursor: sectionKey === "video" ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "20px",
                    fontWeight: "bold",
                    transition: "all 0.3s ease",
                    opacity: sectionKey === "video" ? 0.5 : 1,
                    boxShadow: sectionKey === "video"
                      ? "0 1px 3px rgba(0,0,0,0.05)"
                      : "0 2px 6px rgba(102, 126, 234, 0.15)",
                  }}
                  onMouseEnter={(e) => {
                    if (sectionKey !== "video") {
                      e.target.style.background = "linear-gradient(135deg, rgba(102, 126, 234, 0.2) 0%, rgba(118, 75, 162, 0.2) 100%)";
                      e.target.style.borderColor = "rgba(102, 126, 234, 0.4)";
                      e.target.style.color = "#5568d3";
                      e.target.style.boxShadow = "0 4px 12px rgba(102, 126, 234, 0.25)";
                      e.target.style.transform = "translateX(-3px) scale(1.05)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (sectionKey !== "video") {
                      e.target.style.background = "linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)";
                      e.target.style.borderColor = "rgba(102, 126, 234, 0.2)";
                      e.target.style.color = "#667eea";
                      e.target.style.boxShadow = "0 2px 6px rgba(102, 126, 234, 0.15)";
                      e.target.style.transform = "translateX(0) scale(1)";
                    }
                  }}
                >
                  ◀
                </button>
                <button
                  onClick={() =>
                    setSectionKey((prev) => {
                      const idx = SECTION_KEYS.indexOf(prev);
                      return SECTION_KEYS[Math.min(SECTION_KEYS.length - 1, idx + 1)];
                    })
                  }
                  disabled={sectionKey === "suggested"}
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "10px",
                    border: sectionKey === "suggested"
                      ? "1px solid rgba(33, 37, 41, 0.1)"
                      : "1px solid rgba(102, 126, 234, 0.2)",
                    background: sectionKey === "suggested"
                      ? "rgba(108, 117, 125, 0.08)"
                      : "linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)",
                    color: sectionKey === "suggested" ? "#adb5bd" : "#667eea",
                    cursor: sectionKey === "suggested" ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "20px",
                    fontWeight: "bold",
                    transition: "all 0.3s ease",
                    opacity: sectionKey === "suggested" ? 0.5 : 1,
                    boxShadow: sectionKey === "suggested"
                      ? "0 1px 3px rgba(0,0,0,0.05)"
                      : "0 2px 6px rgba(102, 126, 234, 0.15)",
                  }}
                  onMouseEnter={(e) => {
                    if (sectionKey !== "suggested") {
                      e.target.style.background = "linear-gradient(135deg, rgba(102, 126, 234, 0.2) 0%, rgba(118, 75, 162, 0.2) 100%)";
                      e.target.style.borderColor = "rgba(102, 126, 234, 0.4)";
                      e.target.style.color = "#5568d3";
                      e.target.style.boxShadow = "0 4px 12px rgba(102, 126, 234, 0.25)";
                      e.target.style.transform = "translateX(3px) scale(1.05)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (sectionKey !== "suggested") {
                      e.target.style.background = "linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)";
                      e.target.style.borderColor = "rgba(102, 126, 234, 0.2)";
                      e.target.style.color = "#667eea";
                      e.target.style.boxShadow = "0 2px 6px rgba(102, 126, 234, 0.15)";
                      e.target.style.transform = "translateX(0) scale(1)";
                    }
                  }}
                >
                  ▶
                </button>
              </div>
            </div>

            {/* Render all sections but only show the active one (preserves state) */}
            {renderAllSections()}
          </div>
        </main>
      </div>

      {/* Locked Lesson Modal */}
      <LockedLessonModal
        isOpen={showLockedModal}
        onClose={() => setShowLockedModal(false)}
        previousLessonId={lockedLessonId}
        onGoToQuiz={handleGoToQuiz}
      />

      {/* Reset Progress Confirmation Modal */}
      {showResetModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 10000,
            backdropFilter: "blur(4px)",
          }}
          onClick={() => setShowResetModal(false)}
        >
          <div
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)",
              borderRadius: "16px",
              padding: "32px",
              maxWidth: "500px",
              width: "90%",
              boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
              border: "1px solid rgba(220, 53, 69, 0.2)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ textAlign: "center", marginBottom: "24px" }}>
              <div
                style={{
                  fontSize: "64px",
                  marginBottom: "16px",
                }}
              >
                ⚠️
              </div>
              <h2
                style={{
                  margin: 0,
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#212529",
                  marginBottom: "8px",
                }}
              >
                Reset All Progress?
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: "16px",
                  color: "#6c757d",
                  lineHeight: "1.6",
                }}
              >
                This will permanently delete all your quiz scores and lock all lessons except the first one. This action cannot be undone.
              </p>
            </div>

            <div
              style={{
                background: "rgba(220, 53, 69, 0.1)",
                borderRadius: "12px",
                padding: "16px",
                marginBottom: "24px",
                border: "1px solid rgba(220, 53, 69, 0.2)",
              }}
            >
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: 600,
                  color: "#dc3545",
                  marginBottom: "8px",
                }}
              >
                What will be reset:
              </div>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: "20px",
                  fontSize: "14px",
                  color: "#495057",
                  lineHeight: "1.8",
                }}
              >
                <li>All quiz scores and progress</li>
                <li>All unlocked lessons (except the first one)</li>
                <li>You will return to the first lesson</li>
              </ul>
            </div>

            <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
              <button
                onClick={() => setShowResetModal(false)}
                style={{
                  padding: "12px 24px",
                  borderRadius: "8px",
                  border: "1px solid rgba(33, 37, 41, 0.2)",
                  background: "rgba(255, 255, 255, 0.9)",
                  color: "#495057",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = "rgba(248, 249, 250, 1)";
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = "rgba(255, 255, 255, 0.9)";
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleFullReset}
                style={{
                  padding: "12px 24px",
                  borderRadius: "8px",
                  border: "none",
                  background: "linear-gradient(135deg, #dc3545 0%, #c82333 100%)",
                  color: "#ffffff",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  boxShadow: "0 4px 12px rgba(220, 53, 69, 0.3)",
                }}
                onMouseEnter={(e) => {
                  e.target.style.boxShadow = "0 6px 16px rgba(220, 53, 69, 0.4)";
                  e.target.style.transform = "translateY(-2px)";
                }}
                onMouseLeave={(e) => {
                  e.target.style.boxShadow = "0 4px 12px rgba(220, 53, 69, 0.3)";
                  e.target.style.transform = "translateY(0)";
                }}
              >
                Yes, Reset All Progress
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unlock Success Toast */}
      {showUnlockToast && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            background: "linear-gradient(135deg, #28a745 0%, #20c997 100%)",
            color: "#ffffff",
            padding: "16px 24px",
            borderRadius: "12px",
            boxShadow: "0 8px 24px rgba(40, 167, 69, 0.3)",
            zIndex: 10001,
            display: "flex",
            alignItems: "center",
            gap: "12px",
            animation: "slideIn 0.3s ease",
          }}
        >
          <div style={{ fontSize: "24px" }}>🎉</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: "16px", marginBottom: "4px" }}>
              Lesson Unlocked!
            </div>
            <div style={{ fontSize: "14px", opacity: 0.95 }}>
              {unlockedLessonTitle} is now available
            </div>
          </div>
          <button
            onClick={() => setShowUnlockToast(false)}
            style={{
              background: "rgba(255, 255, 255, 0.2)",
              border: "none",
              color: "#ffffff",
              borderRadius: "50%",
              width: "24px",
              height: "24px",
              cursor: "pointer",
              fontSize: "18px",
              lineHeight: "1",
              marginLeft: "8px",
            }}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
