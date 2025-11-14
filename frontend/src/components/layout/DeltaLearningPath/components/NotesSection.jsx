// frontend/src/components/layout/DeltaLearningPath/components/NotesSection.jsx
import React from "react";
import Notes from "../../../education/Notes";

export default function NotesSection({ lessonId }) {
  return (
    <div style={{ padding: "32px" }}>
      <div
        style={{
          background: "#fff",
          padding: "24px",
          borderRadius: "12px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
        }}
      >
        <Notes justShowContents course_slug={lessonId} />
      </div>
    </div>
  );
}
