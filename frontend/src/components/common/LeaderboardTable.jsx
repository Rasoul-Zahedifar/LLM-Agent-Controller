// frontend/src/components/common/LeaderboardTable.jsx

import React, { useState, useEffect } from 'react';
import fetchInstance from '../../api/fetchInstance';
import UserAvatarCircle from './UserAvatarCircle';
import './LeaderboardTable.css';

const LeaderboardTable = ({ currentUsername, loading = false }) => {
  const [leaderboardData, setLeaderboardData] = useState({
    top_three: [],
    user_rank: null,
    total_users: 0
  });
  const [isLoading, setIsLoading] = useState(loading);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        setIsLoading(true);
        const data = await fetchInstance('/api/grade/leaderboard');
        setLeaderboardData(data);
      } catch (error) {
        console.error('Failed to fetch leaderboard:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (!loading) {
      fetchLeaderboard();
    }
  }, [loading]);

  // Trophy icons for top 3
  const getRankIcon = (rank) => {
    switch (rank) {
      case 1:
        return '🏆';
      case 2:
        return '🥈';
      case 3:
        return '🥉';
      default:
        return '🏅';
    }
  };

  // Get rank color based on position
  const getRankColor = (rank) => {
    switch (rank) {
      case 1:
        return '#FFD700'; // Gold
      case 2:
        return '#C0C0C0'; // Silver
      case 3:
        return '#CD7F32'; // Bronze
      default:
        return '#94A3B8'; // Gray
    }
  };

  if (isLoading) {
    return (
      <div className="leaderboard-table loading">
        <div className="leaderboard-loading-spinner"></div>
        <span>Loading leaderboard...</span>
      </div>
    );
  }

  const { top_three, user_rank, total_users } = leaderboardData;

  // Combine top 3 with user's rank (if not already in top 3)
  const displayRows = [...top_three];
  const isUserInTopThree = top_three.some(user => user.username === currentUsername);

  if (!isUserInTopThree && user_rank) {
    displayRows.push(user_rank);
  }

  return (
    <div
      className={`leaderboard-table ${isExpanded ? 'expanded' : 'collapsed'}`}
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
    >
      {/* Collapsed state - only title */}
      <div className="leaderboard-title-compact">
        <span className="leaderboard-icon">🏆</span>
        <span className="leaderboard-text">LEADERBOARD</span>
        <span className="leaderboard-count">({total_users})</span>
      </div>

      {/* Expanded state - full content */}
      <div className="leaderboard-expanded-content">
        <div className="leaderboard-header">
          <h3 className="leaderboard-title">🏆 LEADERBOARD</h3>
          <div className="leaderboard-subtitle">
            Total Players: {total_users}
          </div>
        </div>

        <div className="leaderboard-content">
          {displayRows.length > 0 ? (
            <div className="leaderboard-rows">
              {displayRows.map((user, index) => {
                const isCurrentUser = user.username === currentUsername;
                const isTopThree = user.rank <= 3;

                // Add separator after top 3 if user is not in top 3
                const shouldShowSeparator = !isUserInTopThree && index === 2;

                return (
                  <React.Fragment key={`${user.username}-${user.rank}`}>
                    <div
                      className={`leaderboard-row ${isCurrentUser ? 'current-user' : ''} ${isTopThree ? 'top-three' : ''}`}
                    >
                      <div className="rank-section">
                        <div
                          className={`rank-number-badge-small ${isTopThree ? 'rank-number-badge-top' : ''}`}
                        >
                          #{user.rank}
                        </div>
                      </div>

                      <div className="user-section">
                        <div className="leaderboard-user-with-avatar">
                          <UserAvatarCircle
                            username={user.username}
                            size={24}
                            onPreviewClose={() => setIsExpanded(false)}
                          />
                          <div className="username">
                            {isTopThree && (
                              <span className="leaderboard-medal">
                                {user.rank === 1 ? '🥇' : user.rank === 2 ? '🥈' : '🥉'}
                              </span>
                            )}
                            <span className="leaderboard-username-text">{user.username}</span>
                            {user.is_teacher === true ? (
                              <span className="leaderboard-teacher-check" title="Teacher" aria-label="Teacher" />
                            ) : null}
                            {isCurrentUser && <span className="you-badge">YOU</span>}
                          </div>
                        </div>
                      </div>

                      <div className="score-section">
                        <div className="score-value">
                          {user.score.toLocaleString()}
                        </div>
                      </div>

                      {/* Animated sparkles for top ranks */}
                      {isTopThree && (
                        <>
                          <div className="rank-sparkle sparkle-1"></div>
                          <div className="rank-sparkle sparkle-2"></div>
                          <div className="rank-sparkle sparkle-3"></div>
                        </>
                      )}
                    </div>
                    {shouldShowSeparator && (
                      <div className="leaderboard-separator"></div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <div className="no-data">
              <span className="no-data-icon">📊</span>
              <span className="no-data-text">No leaderboard data available</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LeaderboardTable;
