import React, { useEffect, useState } from 'react';
import './AppLoadingScreen.css';

const DEFAULT_MESSAGES = [
  'Please wait a moment',
  'Setting things up',
  'Almost ready',
];

const AppLoadingScreen = ({ messages = DEFAULT_MESSAGES }) => {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    if (messages.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % messages.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [messages]);

  const statusText = messages[messageIndex] ?? messages[0];

  return (
    <div className="alc-loading-screen" role="status" aria-live="polite" aria-busy="true">
      <div className="alc-loading-glow alc-loading-glow--a" aria-hidden="true" />
      <div className="alc-loading-glow alc-loading-glow--b" aria-hidden="true" />
      <div className="alc-loading-content">
        <div className="alc-loading-spinner" aria-hidden="true">
          <span className="alc-loading-spinner-ring" />
        </div>
        <p className="alc-loading-label">
          Loading
          <span className="alc-loading-ellipsis" aria-hidden="true">
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        </p>
        <p className="alc-loading-hint" key={statusText}>
          {statusText}
        </p>
      </div>
    </div>
  );
};

export default AppLoadingScreen;
