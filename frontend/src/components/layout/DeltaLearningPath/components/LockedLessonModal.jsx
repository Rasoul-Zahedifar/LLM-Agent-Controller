// frontend/src/components/layout/DeltaLearningPath/components/LockedLessonModal.jsx

import React from "react";

export default function LockedLessonModal({
  open,
  onClose,
  previousLesson,
  onGoToQuiz,
}) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 9999,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "380px",
          background: "#fff",
          padding: "28px",
          borderRadius: "12px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
          textAlign: "center",
        }}
      >
        <h2>🔒 Lesson Locked</h2>
        <p>
          Complete the previous quiz (
          <strong>{previousLesson?.title}</strong>) to unlock.
        </p>

        <div style={{ display: "flex", gap: "14px", marginTop: "20px" }}>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: "8px",
              border: "1px solid #aaa",
              background: "#fff",
            }}
          >
            Close
          </button>

          <button
            onClick={onGoToQuiz}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: "8px",
              background: "#667eea",
              border: "none",
              color: "#fff",
            }}
          >
            Go to Quiz
          </button>
        </div>
      </div>
    </div>
  );
}
