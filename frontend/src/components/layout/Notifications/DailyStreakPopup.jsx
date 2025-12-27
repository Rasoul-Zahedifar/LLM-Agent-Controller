// frontend/src/components/layout/Notifications/DailyStreakPopup.jsx

import React, { useEffect, useState } from 'react';
import './style/DailyStreakPopup.css';

const DailyStreakPopup = ({ isOpen, onClose, username, streakData }) => {
  const [showAnimation, setShowAnimation] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShowAnimation(true);
    } else {
      setShowAnimation(false);
    }
  }, [isOpen]);

  const handleClose = () => {
    setShowAnimation(false);
    setTimeout(() => {
      onClose();
    }, 300);
  };

  if (!isOpen || !streakData) return null;

  const { current_streak, total_streak_score } = streakData;

  const getCongratulationMessage = (streak) => {
    if (streak === 1) return "Welcome back!";
    if (streak === 2) return "Great start!";
    if (streak === 3) return "You're on fire!";
    if (streak === 5) return "Amazing streak!";
    if (streak === 7) return "Week champion!";
    if (streak >= 10) return "Legendary!";
    return "Keep it up!";
  };

  const getStreakColor = (streak) => {
    if (streak >= 10) return "#ff6b6b";
    if (streak >= 7) return "#ffd93d";
    if (streak >= 3) return "#ff8e53";
    return "#4ecdc4";
  };

  return (
    <div className={`daily-streak-popup-overlay ${showAnimation ? 'show' : ''}`} onClick={handleClose}>
      <div className="daily-streak-popup-container" onClick={(e) => e.stopPropagation()}>
        {/* Main popup */}
        <div
          className={`daily-streak-popup ${showAnimation ? 'animate' : ''}`}
          style={{ borderColor: getStreakColor(current_streak) }}
        >
          <div className="streak-header">
            <div
              className="streak-icon"
              style={{ color: getStreakColor(current_streak) }}
            >
              🔥
            </div>
            <h3>Daily Streak!</h3>
          </div>

          <div className="streak-content">
            <p className="greeting">
              Hey <strong>{username}</strong>!
            </p>
            <p className="congratulation">
              {getCongratulationMessage(current_streak)}
            </p>
            <div className="streak-info">
              <div
                className="streak-number"
                style={{ color: getStreakColor(current_streak) }}
              >
                {current_streak}
              </div>
              <div className="streak-label">
                Day{current_streak !== 1 ? 's' : ''} in a row!
              </div>
            </div>
          </div>

          <button className="streak-close-btn" onClick={handleClose}>
            ×
          </button>
        </div>
      </div>
    </div>
  );
};

export default DailyStreakPopup;
