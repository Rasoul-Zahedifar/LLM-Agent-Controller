// frontend/src/components/layout/DeltaLearningPath/components/SuggestedSection.jsx

import React from "react";
import SuggestedVideos from "./SuggestedVideos";

export default function SuggestedSection({ videos }) {
  return (
    <div style={{ padding: "32px" }}>
      <div
        style={{
          background: "#fff",
          borderRadius: "12px",
          padding: "32px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
        }}
      >
        <SuggestedVideos videos={videos} />
      </div>
    </div>
  );
}
