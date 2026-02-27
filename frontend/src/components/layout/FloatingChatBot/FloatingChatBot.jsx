// frontend/src/components/layout/FloatingChatBot/FloatingChatBot.jsx

import React, { useRef } from "react";
import useFloatingChatBot from "./hooks/useFloatingChatBot";
import ChatIcon from "./ChatIcon";
import ChatBox from "./ChatBox";
import "./style/ChatbotAnimation.css";
import "./style/ChatbotIcon.css";
import "./style/ChatbotPanelContainer.css";
import "./style/ChatbotShaking.css";

const FloatingChatBot = ({ mode = "floating" }) => {
  const dockRef = useRef(null);
  const state = useFloatingChatBot({ mode, dockRef });
  const isDocked = mode === "home-sidebar";

  const icon = (
    <ChatIcon
      mode={mode}
      position={state.position}
      dockTravel={state.dockTravel}
      isPaused={isDocked && state.isOpen}
      iconRef={state.iconRef}
      onMouseDown={state.handleIconMouseDown}
      onClick={state.handleIconClick}
      isShaking={state.isShaking}
    />
  );

  const box = (
    <ChatBox
      mode={mode}
      isOpen={state.isOpen}
      chatBoxPosition={state.chatBoxPosition}
      chatBoxDimensions={state.chatBoxDimensions}
      fontSize={state.fontSize}
      chatBoxRef={state.chatBoxRef}
      resizerRef={state.resizerRef}
      messages={state.messages}
      isLoading={state.isLoading}
      messagesEndRef={state.messagesEndRef}
      input={state.input}
      setInput={state.setInput}
      handleSend={state.handleSend}
      handleResizeMouseDown={state.handleResizeMouseDown}
      setIsOpen={state.setIsOpen}
      handleHeaderMouseDown={state.handleHeaderMouseDown}
      handleRefresh={state.handleRefresh}
      disableHeaderDrag={isDocked}
      disableResize={isDocked}
    />
  );

  if (isDocked) {
    return (
      <div className="chatbot-sidebar-dock" ref={dockRef}>
        {icon}
        {box}
      </div>
    );
  }

  return (
    <>
      {icon}
      {box}
    </>
  );
};

export default FloatingChatBot;
