// frontend/src/components/layout/DeltaLearningPath/components/NotesSection.jsx
import React from "react";
import Notes from "../../../education/Notes";

export default function NotesSection({ lessonId }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        minWidth: 0,      
        overflow: "hidden",
      }}
    >
      <div
        style={{
          flex: 1,
          minWidth: 0,      
          overflowY: "auto",
          padding: "32px",
        }}
      >
        <div
          style={{
            background: "#fff",
            padding: "24px",
            borderRadius: "12px",
            boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
            maxWidth: "100%",  
            overflowX: "hidden",  
            wordBreak: "break-word" 
          }}
        >
          <Notes justShowContents course_slug={lessonId} />
        </div>
      </div>
    </div>
  );
}
