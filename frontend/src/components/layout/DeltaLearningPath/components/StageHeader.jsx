// frontend/src/components/layout/DeltaLearningPath/components/StageHeader.jsx

import React from "react";
import { SECTION_LABELS } from "../config/sectionConfig";

export default function StageHeader({ lesson, section }) {
  return (
    <div
      style={{
        padding: "18px 28px",
        borderBottom: "1px solid rgba(0,0,0,0.1)",
        background: "#fff",
      }}
    >
      <h3 style={{ margin: 0 }}>
        {lesson.title} — {SECTION_LABELS[section]}
      </h3>
      <small style={{ color: "#666" }}>{lesson.topic}</small>
    </div>
  );
}
