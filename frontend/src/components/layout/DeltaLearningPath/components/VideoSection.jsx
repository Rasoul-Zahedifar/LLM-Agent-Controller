// frontend/src/components/layout/DeltaLearningPath/components/VideoSection.jsx

import React, { useState, useEffect, useRef } from "react";
import VideoPlayer from "../../../video/VideoPlayer";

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

export default function VideoSection({ videoURL, onVideoTimeUpdate, shouldPause }) {
  const { isMobile } = useResponsive();
  const videoPlayerRef = useRef(null);

  // Force re-render when mobile state changes
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    forceUpdate(prev => prev + 1);
  }, [isMobile]);

  return (
    <div
      style={{
        padding: isMobile ? "16px" : "32px",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: isMobile ? "100%" : "850px",
          background: "#fff",
          padding: isMobile ? "16px" : "24px",
          borderRadius: isMobile ? "8px" : "12px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
        }}
      >
        <VideoPlayer 
          videoURL={videoURL} 
          setCurrentTime={onVideoTimeUpdate}
          shouldPause={shouldPause}
          ref={videoPlayerRef}
        />
      </div>
    </div>
  );
}
