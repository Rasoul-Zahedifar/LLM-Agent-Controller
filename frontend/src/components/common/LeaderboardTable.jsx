// frontend/src/components/common/LeaderboardTable.jsx
import React, { useState, useEffect } from "react";
import fetchInstance from "../../api/fetchInstance";
import UserAvatarCircle from "./UserAvatarCircle";
import "./LeaderboardTable.css";

const LeaderboardTable = ({ currentUsername, loading = false }) => {
  const PAGE_SIZE = 10;
  const INITIAL_TOP_COUNT = 3;

  const [leaderboardData, setLeaderboardData] = useState({
    rows: [],
    top_three: [],
    user_rank: null,
    total_users: 0,
  });
  const [isLoading, setIsLoading] = useState(loading);
  const [visibleCount, setVisibleCount] = useState(INITIAL_TOP_COUNT);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        setIsLoading(true);
        const data = await fetchInstance("/api/grade/leaderboard");
        setLeaderboardData(data || {});
      } catch (error) {
        console.error("Failed to fetch leaderboard:", error);
        setLeaderboardData({ rows: [], top_three: [], user_rank: null, total_users: 0 });
      } finally {
        setIsLoading(false);
      }
    };

    if (!loading) {
      fetchLeaderboard();
    }
  }, [loading]);

  const rowsFromApi = Array.isArray(leaderboardData?.rows) ? leaderboardData.rows : [];
  const topThree = Array.isArray(leaderboardData?.top_three) ? leaderboardData.top_three : [];
  const userRank = leaderboardData?.user_rank || null;
  const totalUsers = Number(leaderboardData?.total_users || rowsFromApi.length || 0);

  const fallbackRows = (() => {
    const merged = [...topThree];
    const hasCurrent = merged.some((row) => row.username === currentUsername);
    if (!hasCurrent && userRank) merged.push(userRank);
    return merged;
  })();

  const sortedRows = (rowsFromApi.length > 0 ? rowsFromApi : fallbackRows)
    .slice()
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return String(a.username).localeCompare(String(b.username));
    });

  const currentUserEntry =
    sortedRows.find((row) => row.username === currentUsername) || userRank || null;

  useEffect(() => {
    setVisibleCount(Math.min(sortedRows.length, INITIAL_TOP_COUNT));
  }, [
    leaderboardData?.rows,
    leaderboardData?.top_three,
    leaderboardData?.user_rank,
    currentUsername,
    sortedRows.length,
  ]);

  if (isLoading) {
    return (
      <div className="leaderboard-table loading">
        <div className="leaderboard-loading-spinner" />
        <span>Loading leaderboard...</span>
      </div>
    );
  }

  const visibleTopRows = sortedRows.slice(0, visibleCount);
  const isCurrentInVisibleTop = currentUserEntry
    ? visibleTopRows.some((row) => row.username === currentUserEntry.username)
    : false;
  const shouldShowDetachedCurrent = Boolean(currentUserEntry && !isCurrentInVisibleTop);
  const rowsToRender = shouldShowDetachedCurrent
    ? [
        ...visibleTopRows,
        { is_separator: true, key: "leaderboard-self-separator" },
        currentUserEntry,
      ]
    : visibleTopRows;

  const hasRows = sortedRows.length > 0;
  const canLoadMore = hasRows && visibleCount < sortedRows.length;

  return (
    <div className="leaderboard-table leaderboard-open">
      <div className="leaderboard-header">
        <h3 className="leaderboard-title">Leaderboard</h3>
        <div className="leaderboard-subtitle">Active Players: {totalUsers}</div>
      </div>

      <div className="leaderboard-content">
        {rowsToRender.length > 0 ? (
          <div className="leaderboard-rows">
            {rowsToRender.map((user) => {
              if (user.is_separator) {
                return <div key={user.key} className="leaderboard-separator" aria-hidden="true" />;
              }

              const isCurrentUser = user.username === currentUsername;
              const isTopThree = Number(user.rank) <= 3;
              const rankBadge = isTopThree ? `Top ${user.rank}` : `#${user.rank}`;
              const isCurrentDetached = shouldShowDetachedCurrent && isCurrentUser;

              return (
                <div
                  key={`${user.username}-${user.rank}`}
                  className={`leaderboard-row ${isCurrentUser ? "current-user" : ""} ${
                    isTopThree ? "top-three" : ""
                  } ${isCurrentDetached ? "current-user-detached" : ""}`}
                >
                  <div className="rank-section">
                    <div className={`rank-number-badge-small ${isTopThree ? "rank-number-badge-top" : ""}`}>
                      {rankBadge}
                    </div>
                  </div>

                  <div className="user-section">
                    <div className="leaderboard-user-with-avatar">
                      <UserAvatarCircle username={user.username} size={21} />
                      <div className="username">
                        <span className="leaderboard-username-text">{user.username}</span>
                        {user.is_teacher === true && !isCurrentUser ? (
                          <span className="leaderboard-teacher-check" title="Teacher" aria-label="Teacher" />
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="score-section">
                    <div className="score-value">{Number(user.score || 0).toLocaleString()}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="no-data">
            <span className="no-data-text">No leaderboard data available</span>
          </div>
        )}
      </div>

      {hasRows ? (
        <button
          type="button"
          className="leaderboard-show-more"
          onClick={() => {
            if (!canLoadMore) return;
            setVisibleCount((prev) => Math.min(sortedRows.length, prev + PAGE_SIZE));
          }}
          disabled={!canLoadMore}
        >
          Show More
        </button>
      ) : null}
    </div>
  );
};

export default LeaderboardTable;
