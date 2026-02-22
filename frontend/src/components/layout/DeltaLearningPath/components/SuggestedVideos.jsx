// frontend/src/components/layout/DeltaLearningPath/components/SuggestedVideos.jsx

import React from "react";
import "../style/SuggestedVideos.css";

export default function SuggestedVideos({ videos }) {
  const safeVideos = Array.isArray(videos) ? videos : [];

  if (safeVideos.length === 0) {
    return (
      <div style={{ color: "#6c757d", textAlign: "center", padding: "24px" }}>
        No suggested videos yet for this lesson.
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "24px",
        justifyContent: "center",
        padding: "20px",
      }}
    >
      {safeVideos.map((v, i) => (
        <a
          key={i}
          href={`https://www.youtube.com/watch?v=${v.videoId}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            width: "280px",
            borderRadius: "12px",
            overflow: "hidden",
            boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            textDecoration: "none",
            background: "#fff",
          }}
        >
          <img
            src={`https://img.youtube.com/vi/${v.videoId}/hqdefault.jpg`}
            style={{ width: "100%", height: "160px", objectFit: "cover" }}
          />
          <div style={{ padding: "12px" }}>
            <h3 style={{ margin: 0, fontSize: "15px", color: "#333" }}>{v.title}</h3>
            <p style={{ margin: "6px 0 0", fontSize: "13px", color: "#666" }}>
              Watch on YouTube →
            </p>
          </div>
        </a>
      ))}
    </div>
  );
}
