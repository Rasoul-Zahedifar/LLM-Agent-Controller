// frontend/src/components/FloatingChatBot.jsx

import React, { useState } from 'react';

const FloatingChatBot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const toggleChat = () => {
    setIsOpen(!isOpen);
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    // Add user message
    setMessages([...messages, { text: input, sender: 'user' }]);
    setInput('');
    setIsLoading(true);

    try {
      // Assuming backend has an endpoint at /api/chat for handling LLM queries
      // You'll need to implement this in backend/app.py using FastAPI or similar
      const response = await fetch('http://localhost:8000/api/chat', { // Adjust port if needed; Streamlit is 8501, but we'll use FastAPI on 8000
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: input }),
      });

      if (!response.ok) throw new Error('Network error');

      const data = await response.json();
      // Add bot response
      setMessages((prev) => [...prev, { text: data.response, sender: 'bot' }]);
    } catch (error) {
      setMessages((prev) => [...prev, { text: 'Error: Could not get response.', sender: 'bot' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className="floating-icon" onClick={toggleChat}>
        🤖 {/* You can replace with an SVG or image icon */}
      </div>
      {isOpen && (
        <div className="chat-box">
          <div className="chat-header">
            <span>Chat with Bot</span>
            <button onClick={toggleChat}>X</button>
          </div>
          <div className="chat-messages">
            {messages.map((msg, index) => (
              <div key={index} className={`message ${msg.sender}`}>
                {msg.text}
              </div>
            ))}
            {isLoading && <div className="message bot">Typing...</div>}
          </div>
          <div className="chat-input">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Type your question..."
            />
            <button onClick={handleSend}>Send</button>
          </div>
        </div>
      )}
    </>
  );
};

export default FloatingChatBot;