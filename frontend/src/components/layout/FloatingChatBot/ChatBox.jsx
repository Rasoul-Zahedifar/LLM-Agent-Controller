// frontend/src/components/layout/FloatingChatBot/ChatBox.jsx

import React, { useEffect, useRef } from "react";
import refreshIcon from "../../../assets/static/appUI/icons-refresh.png";

const ChatBox = ({
  mode = "floating",
  isOpen,
  chatBoxPosition,
  chatBoxDimensions,
  fontSize,
  chatBoxRef,
  resizerRef,
  messages,
  isLoading,
  messagesEndRef,
  input,
  setInput,
  handleSend,
  handleResizeMouseDown,
  setIsOpen,
  handleHeaderMouseDown,
  handleRefresh,
  disableHeaderDrag = false,
  disableResize = false,
}) => {
  const isDockedMode = mode === "home-sidebar";
  const chatBoxWrapperRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (chatBoxWrapperRef.current && !chatBoxWrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, setIsOpen]);

  if (!isOpen) return null;

  const chatBoxStyle = isDockedMode
    ? {
        right: "0px",
        bottom: "calc(100% + 10px)",
        position: "absolute",
        width: `${chatBoxDimensions.width}px`,
        height: `${chatBoxDimensions.height}px`,
        "--chatbot-font-size": `${fontSize}px`,
      }
    : {
        top: `${chatBoxPosition.y}px`,
        left: `${chatBoxPosition.x}px`,
        position: "fixed",
        width: `${chatBoxDimensions.width}px`,
        height: `${chatBoxDimensions.height}px`,
        "--chatbot-font-size": `${fontSize}px`,
      };

  return (
    <div
      className={`chatbot-box chatbot-box-animate ${
        mode === "home-sidebar" ? "chatbot-box--docked" : ""
      }`}
      ref={(el) => {
        chatBoxRef.current = el;
        chatBoxWrapperRef.current = el;
      }}
      style={chatBoxStyle}
    >
      <div
        className="chatbot-header"
        onMouseDown={disableHeaderDrag ? undefined : handleHeaderMouseDown}
      >
        <span>Argo</span>
        <button onClick={handleRefresh} className="chatbot-refresh-button">
          <img
            src={refreshIcon}
            alt="Refresh Icon"
            className="chatbot-refresh-icon"
          />
        </button>
        <button onClick={() => setIsOpen(false)}>×</button>
      </div>

      <div className="chatbot-messages">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`chatbot-message chatbot-message-${msg.sender} chatbot-message-animate`}
          >
            {msg.text}
          </div>
        ))}
        {isLoading && (
          <div className="chatbot-message chatbot-message-bot chatbot-typing">
            <span className="chatbot-typing-dot"></span>
            <span className="chatbot-typing-dot"></span>
            <span className="chatbot-typing-dot"></span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="chatbot-input">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && handleSend()}
          placeholder="Type your question..."
        />
        <button onClick={handleSend} className="chatbot-send-button">
          Send
        </button>
      </div>

      {!disableResize ? (
        <div
          ref={resizerRef}
          className="chatbot-resizer"
          onMouseDown={handleResizeMouseDown}
        />
      ) : null}
    </div>
  );
};

export default ChatBox;
