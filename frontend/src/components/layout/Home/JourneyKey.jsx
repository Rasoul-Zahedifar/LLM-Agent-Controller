// frontend/src/components/layout/Home/JourneyKey.jsx
import React from "react";

const JourneyKey = ({ onStart }) => (
    <button className="journey-floating-key" onClick={onStart}>
      <span className="journey-icon">🚀</span>
      <div className="journey-text">
        <div className="journey-label">Guided Journey</div>
        <div className="journey-title">Continue Learning</div>
      </div>
    </button>
  );
  
  export default JourneyKey;
  