// frontend/src/components/layout/DeltaLearningPath/components/Sidebar.jsx

import React from "react";
import { SECTION_KEYS, SECTION_LABELS } from "../config/sectionConfig";

export default function Sidebar({
  lessons,
  activeLesson,
  locked,
  scores,
  onSelectLesson,
  section,
  onSectionChange,
}) {
  return (
    <aside
      style={{
        width: "280px",
        borderRight: "1px solid rgba(0,0,0,0.1)",
        padding: "16px",
        overflowY: "auto",
      }}
    >
      <h4 style={{ marginBottom: "8px" }}>Lessons</h4>
      {lessons.map((l) => {
        const isActive = l.id === activeLesson;
        const isLocked = locked[l.id];
        const score = scores[l.id];

        return (
          <div key={l.id} style={{ marginBottom: "8px" }}>
            <button
              disabled={isLocked}
              onClick={() => onSelectLesson(l.id)}
              style={{
                width: "100%",
                padding: "10px",
                textAlign: "left",
                borderRadius: "8px",
                border: "1px solid rgba(0,0,0,0.1)",
                background: isActive
                  ? "rgba(102,126,234,0.2)"
                  : isLocked
                  ? "#eee"
                  : "#fff",
              }}
            >
              {isLocked ? "🔒 " : ""}
              {l.title}
              {score && (
                <div style={{ fontSize: "12px", marginTop: "4px" }}>
                  Score: {score.score}/{score.total}
                </div>
              )}
            </button>
          </div>
        );
      })}

      <h4 style={{ marginTop: "24px", marginBottom: "8px" }}>Sections</h4>
      {SECTION_KEYS.map((k) => (
        <button
          key={k}
          disabled={locked[activeLesson]}
          onClick={() => onSectionChange(k)}
          style={{
            width: "100%",
            padding: "10px",
            marginBottom: "6px",
            borderRadius: "8px",
            background: section === k ? "rgba(102,126,234,0.2)" : "#fff",
            border: "1px solid rgba(0,0,0,0.1)",
          }}
        >
          {SECTION_LABELS[k]}
        </button>
      ))}
    </aside>
  );
}
