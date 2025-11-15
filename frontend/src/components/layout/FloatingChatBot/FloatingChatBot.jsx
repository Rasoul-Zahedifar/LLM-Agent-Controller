// frontend/src/components/layout/FloatingChatBot/FloatingChatBot.jsx

import React from "react";
import useFloatingChatBot from "./hooks/useFloatingChatBot";
import ChatIcon from "./ChatIcon";
import ChatBox from "./ChatBox";
import "./style/ChatbotAnimation.css";
import "./style/ChatbotIcon.css";
import "./style/ChatbotPanelContainer.css";
import "./style/ChatbotShaking.css";

const FloatingChatBot = () => {
  const state = useFloatingChatBot();

  return (
    <>
      <ChatIcon
        position={state.position}
        iconRef={state.iconRef}
        onMouseDown={state.handleIconMouseDown}
        isShaking={state.isShaking}
      />
      <ChatBox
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
      />
    </>
  );
};

export default FloatingChatBot;
