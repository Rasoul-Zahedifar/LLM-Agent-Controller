// frontend/src/components/layout/DeltaLearningPath/components/QuizSection.jsx
import React, { useState, useRef, useEffect } from "react";
import Quiz from "../../../education/Quiz";

// Custom hook for responsive design
const useResponsive = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth;
      setIsMobile(width <= 768);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  return { isMobile };
};

export default function QuizSection({
  lessonId,
  onQuizComplete,
  onQuizReset,
  resetKey,
}) {
  const { isMobile } = useResponsive();

  // Force re-render when mobile state changes
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    forceUpdate(prev => prev + 1);
  }, [isMobile]);
  const quizContainerRef = useRef(null);
  const lastScoreRef = useRef(null);
  const [hasNotified, setHasNotified] = useState(false);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);

  // هر بار درس یا resetKey عوض شد → state لوکال ریست
  useEffect(() => {
    setHasNotified(false);
    setQuizSubmitted(false);
    lastScoreRef.current = null;
  }, [lessonId, resetKey]);

  // مانیتور نمره و Submitted
  useEffect(() => {
    if (!quizContainerRef.current || !onQuizComplete) return;

    const checkScore = () => {
      if (!quizContainerRef.current) return;

      const scoreElement =
        quizContainerRef.current.querySelector(".quiz-score");
      const submitButton =
        quizContainerRef.current.querySelector(".quiz-submit");

      const isSubmitted =
        submitButton &&
        submitButton.disabled &&
        submitButton.textContent &&
        submitButton.textContent.includes("Submitted");

      if (isSubmitted) {
        setQuizSubmitted(true);
      }

      if (!isSubmitted || !scoreElement || !scoreElement.textContent) return;

      const match = scoreElement.textContent.match(/(\d+)\s*\/\s*(\d+)/);
      if (!match) return;

      const score = parseInt(match[1], 10);
      const total = parseInt(match[2], 10);
      const scoreKey = `${score}_${total}`;

      if (
        Number.isFinite(score) &&
        total > 0 &&
        scoreKey !== lastScoreRef.current &&
        !hasNotified
      ) {
        lastScoreRef.current = scoreKey;
        setHasNotified(true);
        onQuizComplete(lessonId, score, total);
      }
    };

    const observer = new MutationObserver(checkScore);
    observer.observe(quizContainerRef.current, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });

    const interval = setInterval(checkScore, 500);

    return () => {
      observer.disconnect();
      clearInterval(interval);
    };
  }, [lessonId, resetKey, onQuizComplete, hasNotified]);

  const handleResetClick = () => setShowResetModal(true);

  const confirmReset = () => {
    setShowResetModal(false);
    setHasNotified(false);
    setQuizSubmitted(false);
    lastScoreRef.current = null;
    if (onQuizReset) onQuizReset(lessonId);
  };

  return (
    <div style={{ padding: isMobile ? "16px" : "32px" }}>
      <div
        ref={quizContainerRef}
        style={{
          background: "#fff",
          padding: isMobile ? "16px" : "24px",
          borderRadius: isMobile ? "8px" : "12px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
          position: "relative",
          maxWidth: isMobile ? "93%" : "1200px",
          margin: "0 auto",
          overflowX: "auto",
          overflowWrap: "break-word",
          wordBreak: "break-word",
          hyphens: "auto",
          width: isMobile ? "100%" : "auto",
        }}
      >
        {/* مهم: key می‌دیم که با ریست شدن درس، Quiz ریست بشه */}
        <Quiz key={resetKey} justShowContents course_slug={lessonId} />

        {quizSubmitted && (
          <div
            style={{
              marginTop: "20px",
              paddingTop: "20px",
              borderTop: "1px solid rgba(33,37,41,0.1)",
              display: "flex",
              justifyContent: "center",
            }}
          >
            <button
              onClick={handleResetClick}
              style={{
                padding: "10px 24px",
                borderRadius: "8px",
                border: "none",
                background:
                  "linear-gradient(135deg, #dc3545 0%, #c82333 100%)",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              🔄 Reset Lesson
            </button>
          </div>
        )}
      </div>

      {showResetModal && (
        <div
          onClick={() => setShowResetModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 10000,
            backdropFilter: "blur(4px)",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              padding: isMobile ? "24px" : "32px",
              maxWidth: "480px",
              width: isMobile ? "85%" : "85%",
              boxShadow: "0 8px 32px rgba(0,0,0,0.2)",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "40px", marginBottom: "16px" }}>⚠️</div>
            <h2
              style={{
                margin: 0,
                fontSize: "22px",
                fontWeight: 700,
                marginBottom: "8px",
              }}
            >
              Reset this lesson?
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: "15px",
                color: "#6c757d",
                lineHeight: "1.6",
                marginBottom: "20px",
              }}
            >
              All your quiz answers will be cleared and any later lessons
              unlocked by this quiz will be locked again.
            </p>

            <div
              style={{
                display: "flex",
                gap: "10px",
                justifyContent: "center",
              }}
            >
              <button
                onClick={() => setShowResetModal(false)}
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
                onClick={confirmReset}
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
                Yes, reset lesson
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
