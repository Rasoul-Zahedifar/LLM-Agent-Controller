// frontend/src/components/layout/FloatingChatBot/ChatIcon.jsx

import React from "react";
import robotIcon from "../../../assets/static/appUI/robot-icon.png";

const ChatIcon = ({ position, iconRef, onMouseDown, isShaking }) => {
  return (
    <div
      className={`chatbot-floating-icon ${isShaking ? "shaking" : ""}`}
      ref={iconRef}
      style={{
        top: `${position.y}px`,
        left: `${position.x}px`,
        position: "fixed",
      }}
      onMouseDown={onMouseDown}
    >
      <img src={robotIcon} alt="Chatbot Icon" className="chatbot-robot-icon" />
      {isShaking && (
        <div className="stars">
          <span className="star star1">★</span>
          <span className="star star2">★</span>
          <span className="star star3">★</span>
          <span className="star star4">★</span>
        </div>
      )}
    </div>
  );
};

export default ChatIcon;
