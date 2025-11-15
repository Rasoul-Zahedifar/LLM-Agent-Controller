// frontend/src/components/layout/DeltaLearningPath/components/QuestionBankSection.jsx

import React from "react";
import QuestionBank from "../../../education/QuestionBank";

export default function QuestionBankSection({ lessonId }) {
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
        <QuestionBank justShowContents course_slug={lessonId} />
      </div>
    </div>
  );
}
