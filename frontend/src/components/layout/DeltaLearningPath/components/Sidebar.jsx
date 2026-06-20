// frontend/src/components/layout/DeltaLearningPath/components/Sidebar.jsx
import React, { memo } from "react";
import { SECTION_KEYS, SECTION_LABELS } from "../config/sectionConfig";
import { getJourneyLessonDisplayTitle } from "../config/lessonDisplayTitle";

const getLessonIcon = ({ isInactive, isLocked, isCurrent, isPassed }) => {
  if (isInactive) return "⏳";
  if (isLocked) return "🔒";
  if (isPassed) return "✅";
  if (isCurrent) return "▶";
  return "○";
};

const Sidebar = memo(function Sidebar({
  lessons,
  activeLesson,
  locked,
  scores,
  onSelectLesson,
  section,
  onSectionChange,
  guidedSubParts,
  activeGuidedSubPart,
  onGuidedSubPartChange,
  onResetAll,
  onClose,
  isMobile,
  isNavigationLocked = false,
}) {
  const lessonList = Array.isArray(lessons) ? lessons : [];
  const activeLessonData = lessonList.find((lesson) => lesson.id === activeLesson);
  const isCurrentLessonLocked =
    Boolean(locked[activeLesson]) || activeLessonData?.active === false;

  return (
    <aside
      style={{
        width: "95%",
        height: "97%",
        padding: "12px 10px",
        borderRight: "1px solid rgba(33, 37, 41, 0.1)",
        background:
          "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(248,249,250,0.98) 100%)",
        boxShadow: isMobile ? "2px 0 12px rgba(0,0,0,0.15)" : "2px 0 8px rgba(0,0,0,0.03)",
        borderRadius: isMobile ? "0 12px 12px 0" : "0",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {isMobile && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "12px",
            paddingBottom: "12px",
            borderBottom: "1px solid rgba(33, 37, 41, 0.1)",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              fontSize: "18px",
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
            x
          </button>
        </div>
      )}

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            fontWeight: 700,
            width: "95%",
            marginBottom: 12,
            fontSize: isMobile ? "12px" : "13px",
            color: "#495057",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
            flexShrink: 0,
          }}
        >
          Lessons
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            paddingRight: "4px",
          }}
        >
          {lessonList.map((lesson, index) => {
            const isCurrentLesson = lesson.id === activeLesson;
            const isInactive = lesson.active === false;
            const isLocked = Boolean(locked[lesson.id]);
            const quizScore = scores[lesson.id];
            const hasPassed = Boolean(
              quizScore && Number(quizScore.percentage) >= 70
            );
            const lessonIcon = getLessonIcon({
              isInactive,
              isLocked,
              isCurrent: isCurrentLesson,
              isPassed: hasPassed,
            });

            return (
              <div key={lesson.id} style={{ marginBottom: 8 }}>
                <button
                  onClick={() => {
                    if (!isNavigationLocked) onSelectLesson(lesson.id, index);
                  }}
                  disabled={isNavigationLocked}
                  style={{
                    width: "95%",
                    textAlign: "left",
                    padding: isMobile ? "12px 14px" : "11px 12px",
                    borderRadius: 10,
                    border: isCurrentLesson
                      ? "1px solid rgba(84, 113, 255, 0.45)"
                      : "1px solid rgba(33, 37, 41, 0.11)",
                    background: isCurrentLesson
                      ? "linear-gradient(135deg, rgba(102, 126, 234, 0.16) 0%, rgba(118, 75, 162, 0.14) 100%)"
                      : isLocked
                      ? "rgba(245, 247, 250, 0.88)"
                      : "rgba(255,255,255,0.96)",
                    cursor: isNavigationLocked ? "not-allowed" : "pointer",
                    transition: "all 0.2s ease",
                    boxShadow: isCurrentLesson
                      ? "0 4px 12px rgba(84, 113, 255, 0.20)"
                      : "0 1px 3px rgba(15, 23, 42, 0.06)",
                    opacity: isNavigationLocked ? 0.65 : isLocked ? 0.92 : 1,
                    color: "#1f2937",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: isMobile ? "13px" : "13px",
                          fontWeight: 700,
                          color: isLocked ? "#6b7280" : "#111827",
                          lineHeight: 1.25,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                        title={lesson.title}
                      >
                        {getJourneyLessonDisplayTitle(lesson)}
                      </div>

                      <div
                        style={{
                          fontSize: isMobile ? "11px" : "11px",
                          color: isLocked ? "#9ca3af" : "#6b7280",
                          marginTop: 4,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                        title={lesson.topic}
                      >
                        {lesson.topic}
                      </div>

                      {isInactive && (
                        <div
                          style={{
                            marginTop: 6,
                            fontSize: "10px",
                            color: "#9ca3af",
                            fontWeight: 700,
                            letterSpacing: "0.2px",
                          }}
                        >
                          Coming soon
                        </div>
                      )}

                      {quizScore && !isInactive && (
                        <div
                          style={{
                            marginTop: 6,
                            fontSize: "10px",
                            color: "#1a9b4c",
                            fontWeight: 700,
                            letterSpacing: "0.2px",
                          }}
                        >
                          Score: {quizScore.score}/{quizScore.total} (
                          {Math.round(quizScore.percentage)}%)
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        fontSize: "16px",
                        flexShrink: 0,
                        color: isLocked ? "#6b7280" : "#4f46e5",
                      }}
                    >
                      {lessonIcon}
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          flexShrink: 0,
          marginTop: "10px",
          paddingTop: "12px",
          borderTop: "1px solid rgba(33, 37, 41, 0.12)",
        }}
      >
        {Array.isArray(guidedSubParts) && guidedSubParts.length > 0 ? (
          <>
            <div
              style={{
                fontWeight: 700,
                marginBottom: 12,
                fontSize: isMobile ? "12px" : "13px",
                color: "#495057",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              Learning Steps
            </div>

            <div style={{ display: "grid", gap: 8, width: "95%" }}>
              {guidedSubParts.map((part) => {
                const isCurrentPart = part.key === activeGuidedSubPart;
                const partDisabled = Boolean(part.disabled);
                const isLockedStep = isCurrentLessonLocked || isNavigationLocked || partDisabled;
                const isReport = part.key === "report";
                const borderLeft =
                  !isLockedStep && isReport
                    ? "3px solid rgba(13, 148, 136, 0.75)"
                    : !isLockedStep && isCurrentPart
                      ? "3px solid rgba(102, 126, 234, 0.55)"
                      : "3px solid transparent";
                return (
                  <button
                    key={part.key}
                    type="button"
                    onClick={() => {
                      if (!isLockedStep) onGuidedSubPartChange?.(part.key);
                    }}
                    disabled={isLockedStep}
                    style={{
                      textAlign: "left",
                      padding: isMobile ? "12px 14px" : "11px 14px",
                      borderRadius: 12,
                      borderLeft,
                      background: isCurrentLessonLocked
                        ? "rgba(107, 114, 128, 0.10)"
                        : partDisabled
                          ? "rgba(248, 250, 252, 0.85)"
                          : isCurrentPart
                            ? "linear-gradient(135deg, rgba(102, 126, 234, 0.16) 0%, rgba(118, 75, 162, 0.14) 100%)"
                            : "rgba(255, 255, 255, 0.95)",
                      borderTop: isCurrentLessonLocked
                        ? "1px solid rgba(107, 114, 128, 0.28)"
                        : partDisabled
                          ? "1px solid rgba(203, 213, 225, 0.9)"
                          : isCurrentPart
                            ? "1px solid rgba(102, 126, 234, 0.35)"
                            : "1px solid rgba(33, 37, 41, 0.1)",
                      borderRight: isCurrentLessonLocked
                        ? "1px solid rgba(107, 114, 128, 0.28)"
                        : partDisabled
                          ? "1px solid rgba(203, 213, 225, 0.9)"
                          : isCurrentPart
                            ? "1px solid rgba(102, 126, 234, 0.35)"
                            : "1px solid rgba(33, 37, 41, 0.1)",
                      borderBottom: isCurrentLessonLocked
                        ? "1px solid rgba(107, 114, 128, 0.28)"
                        : partDisabled
                          ? "1px solid rgba(203, 213, 225, 0.9)"
                          : isCurrentPart
                            ? "1px solid rgba(102, 126, 234, 0.35)"
                            : "1px solid rgba(33, 37, 41, 0.1)",
                      color: isCurrentLessonLocked ? "#9ca3af" : partDisabled ? "#94a3b8" : "#1e293b",
                      cursor: isLockedStep ? "not-allowed" : "pointer",
                      opacity: partDisabled && !isCurrentLessonLocked ? 0.72 : isNavigationLocked ? 0.65 : 1,
                      transition: "background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease",
                      boxShadow:
                        !isLockedStep && isCurrentPart
                          ? "0 2px 10px rgba(102, 126, 234, 0.12)"
                          : "0 1px 2px rgba(15, 23, 42, 0.04)",
                      fontSize: isMobile ? "13px" : "13px",
                      fontWeight: 700,
                      letterSpacing: "0.01em",
                    }}
                  >
                    {part.label}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div
              style={{
                fontWeight: 700,
                marginBottom: 12,
                fontSize: isMobile ? "12px" : "13px",
                color: "#495057",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              Sections
            </div>

            <div style={{ display: "grid", gap: 8, width: "95%" }}>
              {SECTION_KEYS.map((key) => {
                const isCurrentSection = key === section;

                return (
                  <button
                    key={key}
                    onClick={() => {
                      if (!isCurrentLessonLocked && !isNavigationLocked) onSectionChange(key);
                    }}
                    disabled={isCurrentLessonLocked || isNavigationLocked}
                    style={{
                      textAlign: "left",
                      padding: isMobile ? "11px 12px" : "10px 12px",
                      borderRadius: 8,
                      background: isCurrentLessonLocked
                        ? "rgba(107, 114, 128, 0.10)"
                        : isCurrentSection
                          ? "linear-gradient(135deg, rgba(102, 126, 234, 0.15) 0%, rgba(118, 75, 162, 0.15) 100%)"
                          : "rgba(255, 255, 255, 0.88)",
                      border: isCurrentLessonLocked
                        ? "1px solid rgba(107, 114, 128, 0.28)"
                        : isCurrentSection
                          ? "1px solid rgba(102, 126, 234, 0.35)"
                          : "1px solid rgba(33, 37, 41, 0.12)",
                      color: isCurrentLessonLocked
                        ? "#9ca3af"
                        : isCurrentSection
                          ? "#495057"
                          : "#6b7280",
                      cursor: isCurrentLessonLocked || isNavigationLocked ? "not-allowed" : "pointer",
                      fontSize: isMobile ? "12px" : "13px",
                      fontWeight: isCurrentSection ? 700 : 600,
                      transition: "all 0.2s ease",
                      boxShadow: isCurrentLessonLocked || isNavigationLocked
                        ? "0 1px 2px rgba(0,0,0,0.03)"
                        : isCurrentSection
                          ? "0 2px 8px rgba(102, 126, 234, 0.15)"
                          : "0 1px 2px rgba(0,0,0,0.05)",
                    }}
                  >
                    {isCurrentLessonLocked ? "🔒 " : ""}
                    {SECTION_LABELS[key]}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {onResetAll && (
          <div
            style={{
              width: "95%",
              marginTop: "18px",
              paddingTop: "12px",
              borderTop: "1px dashed rgba(220,53,69,0.32)",
            }}
          >
            <button
              onClick={() => {
                if (!isNavigationLocked) onResetAll();
              }}
              disabled={isNavigationLocked}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid rgba(220,53,69,0.48)",
                background:
                  "linear-gradient(135deg, rgba(220,53,69,0.08) 0%, rgba(220,53,69,0.18) 100%)",
                color: "#c82333",
                fontSize: isMobile ? "12px" : "13px",
                fontWeight: 700,
                cursor: isNavigationLocked ? "not-allowed" : "pointer",
                opacity: isNavigationLocked ? 0.6 : 1,
              }}
            >
              Reset All Progress
            </button>
          </div>
        )}
      </div>
    </aside>
  );
});

Sidebar.displayName = "Sidebar";

export default Sidebar;
