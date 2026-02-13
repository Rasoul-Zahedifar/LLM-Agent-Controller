// frontend/src/components/layout/DeltaLearningPath/components/Sidebar.jsx
import React, { memo } from "react";
import { SECTION_KEYS, SECTION_LABELS } from "../config/sectionConfig";

const Sidebar = memo(function Sidebar({
  lessons,
  activeLesson,
  locked,
  scores,
  onSelectLesson,
  section,
  onSectionChange,
  onResetAll,
  onClose,
  isMobile,
}) {
  return (
    <aside
      style={{
        width: "95%",
        height: "97%",
        padding: "12px 8px",
        borderRight: "1px solid rgba(33, 37, 41, 0.1)",
        background:
          "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(248,249,250,0.98) 100%)",
        overflowY: "auto",
        boxShadow: isMobile ? "2px 0 12px rgba(0,0,0,0.15)" : "2px 0 8px rgba(0,0,0,0.03)",
        borderRadius: isMobile ? "0 12px 12px 0" : "0",
      }}
    >
      {/* Mobile Close Button */}
      {isMobile && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px",
            paddingBottom: "12px",
            borderBottom: "1px solid rgba(33, 37, 41, 0.1)",
          }}
        >
          <div
            style={{
              fontSize: "20px",
              fontWeight: 700,
              color: "#495057",
            }}
          >
            Navigation
          </div>
          <button
            onClick={onClose}
            style={{
              padding: "6px 10px",
              borderRadius: "6px",
              border: "1px solid rgba(33, 37, 41, 0.2)",
              background: "#fff",
              cursor: "pointer",
              color: "#6c757d",
              fontSize: "16px",
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Lessons title */}
      <div
        style={{
          fontWeight: 700,
          width: "95%",
          marginBottom: 16,
          fontSize: isMobile ? "12px" : "13px",
          color: "#495057",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          background: "transparent",
        }}
      >
        Lessons
      </div>

      {lessons.map((l, index) => {
        const isActive = l.id === activeLesson;
        const isLocked = locked[l.id];
        const quizScore = scores[l.id];

        return (
          <div key={l.id} style={{ marginBottom: 8 }}>
            <button
              onClick={() => onSelectLesson(l.id, index)}
              style={{
                width: "95%",
                textAlign: "left",
                padding: isMobile ? "14px 16px" : "12px 14px",
                borderRadius: 8,
                // مهم: فقط وقتی active هست گرادیانت بگیر، بقیه شفاف
                background: isActive
                  ? "linear-gradient(135deg, rgba(102, 126, 234, 0.15) 0%, rgba(118, 75, 162, 0.15) 100%)"
                  : "transparent",
                border: isActive
                  ? "1px solid rgba(102, 126, 234, 0.4)"
                  : "1px solid rgba(33, 37, 41, 0.1)",
                color: isLocked ? "#adb5bd" : "#6c757d",
                cursor: "pointer", // locked هم clickable هست ولی parent هندل می‌کند
                transition: "all 0.2s ease",
                boxShadow: isActive
                  ? "0 2px 8px rgba(102, 126, 234, 0.18)"
                  : "none",
                opacity: isLocked ? 0.7 : 1,
                backgroundClip: "padding-box",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  alignItems: "center",
                  background: "transparent",
                }}
              >
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: isMobile ? "13px" : "14px",
                      fontWeight: 600,
                      color: isLocked ? "#adb5bd" : "#212529",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      background: "transparent",
                    }}
                  >
                    {isLocked && <span style={{ fontSize: "18px" }}>🔒</span>}
                    {/* متن تیتر کاملاً شفاف */}
                    <span style={{ background: "transparent" }}>{l.title}</span>
                  </div>
                  <div
                    style={{
                      fontSize: isMobile ? "12px" : "13px",
                      color: isLocked ? "#adb5bd" : "#6c757d",
                      marginTop: "4px",
                      background: "transparent",
                    }}
                  >
                    {l.topic}
                  </div>
                  {quizScore && !isLocked && (
                    <div
                      style={{
                        fontSize: isMobile ? "9px" : "10px",
                        color:
                          quizScore.percentage >= 70
                            ? "#28a745"
                            : "#ffc107",
                        marginTop: "6px",
                        fontWeight: 600,
                        background: "transparent",
                      }}
                    >
                      Quiz: {quizScore.score}/{quizScore.total} (
                      {Math.round(quizScore.percentage)}%)
                    </div>
                  )}
                </div>
                <div
                  style={{
                    fontSize: "16px",
                    color: isLocked
                      ? "#adb5bd"
                      : isActive
                      ? "#667eea"
                      : "#adb5bd",
                    background: "transparent",
                  }}
                >
                  {isLocked ? "🔒" : isActive ? "●" : "○"}
                </div>
              </div>
            </button>
          </div>
        );
      })}

      {/* Divider */}
      <div
        style={{
          height: 20,
          borderTop: "1px solid rgba(33, 37, 41, 0.1)",
          marginTop: "8px",
          paddingTop: "16px",
        }}
      />

      {/* Sections */}
      <div
        style={{
          fontWeight: 700,
          marginBottom: 16,
          fontSize: isMobile ? "12px" : "13px",
          color: "#495057",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
        }}
      >
        Sections
      </div>

      <div style={{ display: "grid", gap: 8, width: "95%", }}>
        {SECTION_KEYS.map((key) => {
          const isActive = key === section;
          const isLessonLocked = locked[activeLesson];

          return (
            <button
              key={key}
              onClick={() => {
                if (!isLessonLocked) onSectionChange(key);
              }}
              disabled={isLessonLocked}
              style={{
                textAlign: "left",
                padding: isMobile ? "12px 14px" : "10px 12px",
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
                color: isLessonLocked
                  ? "#adb5bd"
                  : isActive
                  ? "#495057"
                  : "#6c757d",
                cursor: isLessonLocked ? "not-allowed" : "pointer",
                fontSize: isMobile ? "12px" : "13px",
                fontWeight: isActive ? 600 : 500,
                transition: "all 0.2s ease",
                boxShadow: isLessonLocked
                  ? "0 1px 2px rgba(0,0,0,0.05)"
                  : isActive
                  ? "0 2px 8px rgba(102, 126, 234, 0.15)"
                  : "0 1px 2px rgba(0,0,0,0.05)",
                opacity: isLessonLocked ? 0.6 : 1,
              }}
            >
              {isLessonLocked && "🔒 "}
              {SECTION_LABELS[key]}
            </button>
          );
        })}
      </div>

      {/* Reset All */}
      {onResetAll && (
        <div
          style={{
            width: "95%",
            marginTop: "24px",
            paddingTop: "12px",
            borderTop: "1px dashed rgba(220,53,69,0.3)",
          }}
        >
          <button
            onClick={onResetAll}
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid rgba(220,53,69,0.5)",
              background:
                "linear-gradient(135deg, rgba(220,53,69,0.08) 0%, rgba(220,53,69,0.18) 100%)",
              color: "#c82333",
              fontSize: isMobile ? "12px" : "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            🧹 Reset All Progress
          </button>
        </div>
      )}
    </aside>
  );
});

Sidebar.displayName = 'Sidebar';

export default Sidebar;
