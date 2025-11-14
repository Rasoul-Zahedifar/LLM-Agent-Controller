// frontend/src/components/layout/DeltaLearningPath/config/styles.js

export const SHELL = {
    container: {
      width: "100vw",
      height: "100vh",
      background: "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 50%, #dee2e6 100%)",
      color: "#212529",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
    },
    page: { flex: 1, display: "flex", overflow: "hidden" },
  
    sidebar: {
      width: 300,
      padding: "16px 12px",
      background: "rgba(255,255,255,0.9)",
      overflowY: "auto",
      borderRight: "1px solid rgba(0,0,0,0.1)",
    },
  
    contentWrap: {
      flex: 1,
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    },
  
    stage: { flex: 1, display: "flex", flexDirection: "column" },
  };
  