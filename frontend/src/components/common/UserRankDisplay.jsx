// frontend/src/components/common/UserRankDisplay.jsx

import React, { useState, useEffect } from 'react';
import './UserRankDisplay.css';

const UserRankDisplay = ({ score, loading = false, username }) => {
  const [displayUsername, setDisplayUsername] = useState('Player');

  useEffect(() => {
    // Get username from localStorage or props
    const storedUsername = localStorage.getItem('username') || username || 'Player';
    setDisplayUsername(storedUsername);
  }, [username]);

  // Define Dota2-style ranking system based on score
  const getRankInfo = (score) => {
    if (score < 5) return {
      name: 'HERALD',
      icon: '🛡️',
      tier: 'I',
      color: '#64748B',
      bgColor: 'linear-gradient(135deg, #1E293B 0%, #334155 100%)',
      borderGradient: 'linear-gradient(45deg, #64748B, #94A3B8)',
      description: 'The Journey Begins',
      flameIntensity: 0.1
    };

    if (score < 15) return {
      name: 'GUARDIAN',
      icon: '⚔️',
      tier: 'II',
      color: '#3B82F6',
      bgColor: 'linear-gradient(135deg, #1E40AF 0%, #3B82F6 100%)',
      borderGradient: 'linear-gradient(45deg, #3B82F6, #60A5FA, #93C5FD)',
      description: 'First Steps',
      flameIntensity: 0.3
    };

    if (score < 45) return {
      name: 'CRUSADER',
      icon: '🔥',
      tier: 'III',
      color: '#10B981',
      bgColor: 'linear-gradient(135deg, #047857 0%, #10B981 100%)',
      borderGradient: 'linear-gradient(45deg, #10B981, #34D399, #6EE7B7)',
      description: 'Path of Valor',
      flameIntensity: 0.5
    };

    if (score < 90) return {
      name: 'ARCHON',
      icon: '⚡',
      tier: 'IV',
      color: '#F59E0B',
      bgColor: 'linear-gradient(135deg, #D97706 0%, #F59E0B 100%)',
      borderGradient: 'linear-gradient(45deg, #F59E0B, #FBBF24, #FDE68A)',
      description: 'Arcane Mastery',
      flameIntensity: 0.7
    };

    if (score < 150) return {
      name: 'LEGEND',
      icon: '🌟',
      tier: 'V',
      color: '#EF4444',
      bgColor: 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)',
      borderGradient: 'linear-gradient(45deg, #EF4444, #F87171, #FCA5A5)',
      description: 'Legendary Status',
      flameIntensity: 0.8
    };

    if (score < 225) return {
      name: 'ANCIENT',
      icon: '🐉',
      tier: 'VI',
      color: '#8B5CF6',
      bgColor: 'linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%)',
      borderGradient: 'linear-gradient(45deg, #8B5CF6, #A78BFA, #C4B5FD)',
      description: 'Ancient Power',
      flameIntensity: 0.9
    };

    if (score < 320) return {
      name: 'DIVINE',
      icon: '✨',
      tier: 'VII',
      color: '#EC4899',
      bgColor: 'linear-gradient(135deg, #DB2777 0%, #EC4899 100%)',
      borderGradient: 'linear-gradient(45deg, #EC4899, #F472B6, #F9A8D4)',
      description: 'Divine Essence',
      flameIntensity: 1.0
    };

    return {
      name: 'IMMORTAL',
      icon: '👑',
      tier: 'VIII',
      color: '#F97316',
      bgColor: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)',
      borderGradient: 'linear-gradient(45deg, #F97316, #FB923C, #FDBA74, #FED7AA)',
      description: 'Immortal Legend',
      flameIntensity: 1.2
    };
  };

  const rankInfo = getRankInfo(score);

  if (loading) {
    return (
      <div className="user-rank-display loading">
        <div className="rank-loading-spinner"></div>
        <span>Loading...</span>
      </div>
    );
  }

  const nextRankPoints = Math.max(0, getNextRankThreshold(score) - score);
  const nextRankName = score >= 100 ? 'MAX' : getRankInfo(getNextRankThreshold(score)).name;
  const currentRankMin = score === 0 ? 0 : (score < 5 ? 0 : score < 15 ? 5 : score < 30 ? 15 : score < 50 ? 30 : score < 75 ? 50 : score < 100 ? 75 : 100);
  const progressPercentage = score >= 100 ? 100 : ((score - currentRankMin) / (getNextRankThreshold(score) - currentRankMin)) * 100;

  return (
    <div className={`user-rank-display ${score >= 100 ? 'legendary' : ''} ${score >= 75 ? 'divine' : ''}`}>
      <div className="rank-header">
        <div className="user-info">
          <div className="username">{displayUsername}</div>
          <div className="rank-tier">
            <span className="rank-name-text">{rankInfo.name}</span>
            <span className="rank-number-badge">{rankInfo.tier}</span>
          </div>
        </div>

        <div className="rank-icon-container">
          <span className="rank-icon" role="img" aria-label={rankInfo.name}>
            {rankInfo.icon}
          </span>
          <div className="rank-glow"></div>
          {/* Fantasy sparkles for divine ranks */}
          {(score >= 75) && (
            <>
              <div className="fantasy-sparkle sparkle-1">✦</div>
              <div className="fantasy-sparkle sparkle-2">✧</div>
              <div className="fantasy-sparkle sparkle-3">✨</div>
            </>
          )}
        </div>

        <div className="rank-score-display">
          <span className="score-label">SCORE</span>
          <span className="score-value">{score}</span>
        </div>
      </div>

      {nextRankPoints > 0 && (
        <div className="rank-progress-section">
          <div className="progress-header">
            <span className="progress-label">Next: {nextRankName}</span>
            <span className="progress-count">{nextRankPoints} pts</span>
          </div>
          <div className="rank-progress-bar">
            <div
              className="rank-progress-fill"
              style={{
                width: `${Math.max(0, Math.min(100, progressPercentage))}%`,
                background: `linear-gradient(90deg, ${rankInfo.color}90, ${rankInfo.color})`
              }}
            ></div>
            <div className="progress-shine"></div>
          </div>
        </div>
      )}

      {score >= 100 && (
        <div className="max-rank-indicator">
          <span className="max-star">⭐</span>
          <span className="max-text">MAX RANK</span>
          <span className="max-star">⭐</span>
        </div>
      )}
    </div>
  );
};

// Helper function to calculate next rank threshold
const getNextRankThreshold = (currentScore) => {
  if (currentScore < 1) return 1;
  if (currentScore < 5) return 5;
  if (currentScore < 15) return 15;
  if (currentScore < 30) return 30;
  if (currentScore < 50) return 50;
  if (currentScore < 75) return 75;
  if (currentScore < 100) return 100;
  return currentScore + 25; // For higher ranks
};

export default UserRankDisplay;
