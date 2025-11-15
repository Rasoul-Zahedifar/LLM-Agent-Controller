// frontend/src/components/layout/DeltaLearningPath/components/VideoSection.jsx

import React from "react";
import VideoPlayer from "../../../video/VideoPlayer";

export default function VideoSection({ videoURL }) {
  return (
    <div
      style={{
        padding: "32px",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "850px",
          background: "#fff",
          padding: "24px",
          borderRadius: "12px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
        }}
      >
        <VideoPlayer videoURL={videoURL} />
      </div>
    </div>
  );
}
