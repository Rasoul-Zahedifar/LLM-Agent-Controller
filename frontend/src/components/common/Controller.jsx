// frontend/src/components/common/Controller.jsx

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import '../../assets/style/main.css';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { API_BASE_URL } from '../../constants/api.constants';
import { DEFAULT_MODEL, DEFAULT_TEMPERATURE, LLM_MODELS } from '../../constants/llm.constants';

const api = axios.create({
  baseURL: API_BASE_URL // Point to the backend server
});

const Controller = () => {
  const [sessions, setSessions] = useState({});
  const [activeSession, setActiveSession] = useState(null);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [temperature, setTemperature] = useState(DEFAULT_TEMPERATURE);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const chatEndRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const newSid = uuidv4();
    setSessions({ [newSid]: { messages: [], title: 'Untitled' } });
    setActiveSession(newSid);
  }, []);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [sessions[activeSession]?.messages]);

  const handleSend = async () => {
    if (!message.trim() || !activeSession || isLoading) return;

    const currentSession = sessions[activeSession];
    const newMessages = [...currentSession.messages, { role: 'user', content: message }];
    const updatedSessions = { ...sessions, [activeSession]: { ...currentSession, messages: newMessages } };
    setSessions(updatedSessions);
    setMessage('');
    setIsLoading(true);

    const history = currentSession.messages.filter(m => m.role === 'user' || m.role === 'assistant');
    const res = await api.post('/chat', { history, message, model, temperature });

    newMessages.push({ role: 'assistant', content: res.data.response });
    updatedSessions[activeSession].messages = newMessages;
    setSessions(updatedSessions);
    setIsLoading(false);
  };

  const handleNewSession = () => {
    const newSid = uuidv4();
    setSessions({ ...sessions, [newSid]: { messages: [], title: 'Untitled' } });
    setActiveSession(newSid);
  };

  const handleDeleteSession = (sid) => {
    const newSessions = { ...sessions };
    delete newSessions[sid];
    setSessions(newSessions);
    if (sid === activeSession) {
      const remaining = Object.keys(newSessions)[0];
      setActiveSession(remaining || null);
    }
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const handleBackToMenu = () => {
    navigate('/'); 
  };

  const currentMessages = sessions[activeSession]?.messages || [];

  return (
    <div className="controller-app">
      <div className={`controller-sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="controller-sidebar-content">
          <button onClick={handleBackToMenu} className="controller-button">⬅ Back to Menu</button>
          <select className="controller-select" value={model} onChange={(e) => setModel(e.target.value)}>
            {LLM_MODELS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
          <input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={temperature}
            onChange={(e) => setTemperature(parseFloat(e.target.value))}
            className="controller-slider"
          />
          <button onClick={handleNewSession} className="controller-button">➕ New Chat</button>
          <div className="controller-sessions">
            {Object.keys(sessions).map((sid) => (
              <div key={sid} className={`controller-session-item ${sid === activeSession ? 'active' : ''}`}>
                <button onClick={() => setActiveSession(sid)}>{sessions[sid].title}</button>
                <button onClick={() => handleDeleteSession(sid)}>🗑️</button>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className={`controller-main ${isSidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="controller-left">
          <button className="controller-toggle-sidebar" onClick={toggleSidebar}>
            {isSidebarOpen ? '◄' : '☰'}
          </button>
          <div className="controller-chat-section">
            <div className="controller-chat-box">
              {currentMessages.map((msg, idx) => (
                <div key={idx} className={`controller-message ${msg.role}`}>
                  <span className="message-icon">{msg.role === 'user' ? '🧑' : '🤖'}</span>
                  <span className="message-content">{msg.content}</span>
                </div>
              ))}
              {isLoading && (
                <div className="controller-message assistant">
                  <span className="message-icon">🤖</span>
                  <span className="message-content">Processing...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            <div className="controller-input-section">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                className="controller-input"
                placeholder="Say something"
              />
              <button onClick={handleSend} className="controller-send">Send</button>
            </div>
          </div>
          <div className="controller-coming-soon">
            Coming Soon
          </div>
        </div>
        <div className="controller-right">
          Coming Soon
        </div>
      </div>
    </div>
  );
};

export default Controller;