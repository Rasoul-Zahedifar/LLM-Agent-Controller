// frontend/src/components/layout/DeltaLearningPath/components/QuizSection.jsx
import React, { useState, useRef, useEffect } from "react";
import Quiz from "../../../education/Quiz";

export default function QuizSection({
  lessonId,
  onQuizComplete,
  onQuizReset,
  resetKey,
}) {
  const containerRef = useRef(null);
  const lastScore = useRef(null);
  const [notified, setNotified] = useState(false);

  useEffect(() => {
    setNotified(false);
    lastScore.current = null;
  }, [lessonId, resetKey]);

  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new MutationObserver(() => checkScore());
    observer.observe(containerRef.current, { subtree: true, childList: true });

    const checkScore = () => {
      const el = containerRef.current.querySelector(".quiz-score");
      if (!el) return;

      const match = el.textContent.match(/(\d+)\s*\/\s*(\d+)/);
      if (!match) return;

      const [_, score, total] = match.map(Number);
      const key = `${score}_${total}`;

      if (!notified && key !== lastScore.current) {
        lastScore.current = key;
        setNotified(true);
        onQuizComplete(lessonId, score, total);
      }
    };

    return () => observer.disconnect();
  }, [notified]);

  return (
    <div ref={containerRef} style={{ padding: "32px" }}>
      <div
        style={{
          background: "#fff",
          padding: "24px",
          borderRadius: "12px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
        }}
      >
        <Quiz justShowContents course_slug={lessonId} key={resetKey} />
        <button
          onClick={() => onQuizReset(lessonId)}
          style={{
            marginTop: "20px",
            background: "#dc3545",
            color: "#fff",
            padding: "10px 14px",
            borderRadius: "8px",
            border: "none",
            cursor: "pointer",
          }}
        >
          Reset Lesson
        </button>
      </div>
    </div>
  );
}
