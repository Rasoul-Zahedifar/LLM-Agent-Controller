// frontend/src/components/layout/DeltaLearningPath/components/NotesSection.jsx
import React, { useState, useEffect, memo } from "react";
import Notes from "../../../education/Notes";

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

const NotesSection = memo(function NotesSection({ lessonId }) {
  const { isMobile } = useResponsive();

  // Force re-render when mobile state changes
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    forceUpdate(prev => prev + 1);
  }, [isMobile]);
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
          padding: isMobile ? "16px" : "32px",
        }}
      >
        <div
          style={{
            background: "#fff",
            padding: isMobile ? "16px" : "24px",
            borderRadius: isMobile ? "8px" : "12px",
            boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
            overflowX: "auto",
            overflowWrap: "break-word",
            wordBreak: "break-word",
            hyphens: "auto",
            margin: isMobile ? "0" : "0 auto",
            maxWidth: isMobile ? "93%" : "1200px",
            width: isMobile ? "100%" : "auto",
          }}
        >
          <Notes justShowContents course_slug={lessonId} />
        </div>
      </div>
    </div>
  );
});

NotesSection.displayName = 'NotesSection';

export default NotesSection;
