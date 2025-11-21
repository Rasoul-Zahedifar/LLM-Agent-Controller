// frontend/src/components/layout/DeltaLearningPath/components/LockedLessonModal.jsx
import React from "react";

export default function LockedLessonModal({
  open,
  onClose,
  unlockedLesson,  // last unlocked lesson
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
        backdropFilter: "blur(4px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "400px",
          maxWidth: "90%",
          background: "linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)",
          padding: "28px",
          borderRadius: "16px",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
          border: "1px solid rgba(102, 126, 234, 0.2)",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: "60px", marginBottom: "12px" }}>🔒</div>
        <h2
          style={{
            margin: 0,
            fontSize: "22px",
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
            fontSize: "15px",
            color: "#6c757d",
            lineHeight: "1.6",
            marginBottom: "18px",
          }}
        >
          This lesson is currently locked. To unlock it, you need to pass the
          quiz of the last unlocked lesson with a score of at least 70%.
        </p>

        {unlockedLesson && (
          <div
            style={{
              background: "rgba(102, 126, 234, 0.08)",
              borderRadius: "12px",
              padding: "14px",
              marginBottom: "18px",
              border: "1px solid rgba(102,126,234,0.2)",
              textAlign: "left",
            }}
          >
            <div
              style={{
                fontSize: "12px",
                fontWeight: 600,
                color: "#667eea",
                marginBottom: "4px",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              Last unlocked lesson
            </div>
            <div
              style={{
                fontSize: "15px",
                fontWeight: 600,
                color: "#212529",
              }}
            >
              {unlockedLesson.title}
            </div>
            <div
              style={{
                fontSize: "12px",
                color: "#6c757d",
                marginTop: "2px",
              }}
            >
              {unlockedLesson.topic}
            </div>
          </div>
        )}

        <div
          style={{
            display: "flex",
            gap: "10px",
            marginTop: "10px",
            justifyContent: "center",
          }}
        >
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: "8px",
              border: "1px solid rgba(33,37,41,0.2)",
              background: "#fff",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Close
          </button>
          {unlockedLesson && (
            <button
              onClick={onGoToQuiz}
              style={{
                flex: 1,
                padding: "10px",
                borderRadius: "8px",
                border: "none",
                background:
                  "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                color: "#fff",
                cursor: "pointer",
                fontWeight: 600,
                boxShadow: "0 4px 12px rgba(102,126,234,0.3)",
              }}
            >
              Go to Quiz
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
