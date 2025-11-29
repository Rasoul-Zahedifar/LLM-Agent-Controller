// frontend/src/components/layout/DeltaLearningPath/components/SuggestedSection.jsx

import React, { useState, useEffect } from "react";
import SuggestedVideos from "./SuggestedVideos";

// Custom hook for responsive design
const useResponsive = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth;
      setIsMobile(width <= 768);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  return { isMobile };
};

export default function SuggestedSection({ videos }) {
  const { isMobile } = useResponsive();

  // Force re-render when mobile state changes
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    forceUpdate(prev => prev + 1);
  }, [isMobile]);

  return (
    <div style={{ padding: isMobile ? "16px" : "32px" }}>
      <div
        style={{
          background: "#fff",
          borderRadius: isMobile ? "8px" : "12px",
          padding: isMobile ? "16px" : "32px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
          maxWidth: isMobile ? "95%" : "1200px",
          margin: "0 auto",
          overflowX: "auto",
          overflowWrap: "break-word",
          wordBreak: "break-word",
          hyphens: "auto",
          width: isMobile ? "100%" : "auto",
        }}
      >
        <SuggestedVideos videos={videos} />
      </div>
    </div>
  );
}
