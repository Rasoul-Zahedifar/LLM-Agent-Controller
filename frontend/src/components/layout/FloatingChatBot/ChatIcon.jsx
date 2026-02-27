// frontend/src/components/layout/FloatingChatBot/ChatIcon.jsx

import React from "react";
import robotIcon from "../../../assets/static/appUI/robot-icon.png";

const ChatIcon = ({
  mode = "floating",
  position,
  dockTravel = 0,
  isPaused = false,
  iconRef,
  onMouseDown,
  onClick,
  isShaking,
}) => {
  const isDocked = mode === "home-sidebar";
  const iconStyle = isDocked
    ? {
        position: "absolute",
        "--chatbot-dock-edge": "18px",
        "--chatbot-dock-travel": `${dockTravel}px`,
      }
    : {
        top: `${position.y}px`,
        left: `${position.x}px`,
        position: "fixed",
      };

  return (
    <div
      className={`chatbot-floating-icon ${isShaking ? "shaking" : ""} ${
        isDocked ? "chatbot-floating-icon--docked" : ""
      } ${isDocked && isPaused ? "is-paused" : ""}`}
      ref={iconRef}
      style={iconStyle}
      onMouseDown={
        isDocked
          ? (event) => {
              event.stopPropagation();
              if (event.button === 0) {
                onClick?.();
              }
            }
          : onMouseDown
      }
      onMouseUp={
        isDocked
          ? (event) => {
              event.stopPropagation();
            }
          : undefined
      }
      onClick={isDocked ? onClick : undefined}
      role={isDocked ? "button" : undefined}
      tabIndex={isDocked ? 0 : undefined}
      onKeyDown={
        isDocked
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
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
