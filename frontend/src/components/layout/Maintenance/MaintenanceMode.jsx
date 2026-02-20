// frontend/src/components/layout/Maintenance/MaintenanceMode.jsx
import React, { useEffect, useState } from 'react';
import './style/MaintenanceMode.css';

const MaintenanceMode = () => {
  const [dots, setDots] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      setDots(prev => prev.length >= 3 ? '' : prev + '.');
    }, 500);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="maintenance-container">
      <div className="maintenance-content">
        {/* Animated Logo/Icon */}
        <div className="maintenance-icon">
          <div className="gear-container">
            <div className="gear gear1">
              <div className="gear-inner">
                <div className="gear-teeth"></div>
              </div>
            </div>
            <div className="gear gear2">
              <div className="gear-inner">
                <div className="gear-teeth"></div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Message */}
        <div className="maintenance-message">
          <h1 className="maintenance-title">
            🚧 System Maintenance
          </h1>
          <p className="maintenance-subtitle">
            We're working hard to improve your experience
          </p>
        </div>

        {/* Progress Animation */}
        <div className="maintenance-progress">
          <div className="progress-bar">
            <div className="progress-fill"></div>
          </div>
          <p className="progress-text">
            Working on improvements{dots}
          </p>
        </div>

        {/* Additional Messages */}
        <div className="maintenance-details">
          <div className="detail-item">
            <span className="detail-icon">🔧</span>
            <span>Updating system components</span>
          </div>
          <div className="detail-item">
            <span className="detail-icon">⚡</span>
            <span>Optimizing performance</span>
          </div>
          <div className="detail-item">
            <span className="detail-icon">🛡️</span>
            <span>Enhancing security</span>
          </div>
        </div>

        {/* Encouragement */}
        <div className="maintenance-footer">
          <p className="footer-text">
            Thank you for your patience! We'll be back soon.
          </p>
          <div className="heartbeat">
            <span>💙</span>
          </div>
        </div>
      </div>

      {/* Background Effects */}
      <div className="maintenance-bg">
        <div className="floating-shapes">
          <div className="shape shape1">⚙️</div>
          <div className="shape shape2">🔧</div>
          <div className="shape shape3">💡</div>
          <div className="shape shape4">🚀</div>
        </div>
      </div>
    </div>
  );
};

export default MaintenanceMode;
