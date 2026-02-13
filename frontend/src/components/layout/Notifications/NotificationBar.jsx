// frontend/src/components/layout/Notifications/NotificationBar.jsx

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import fetchInstance from '../../../api/fetchInstance';
import DailyStreakPopup from './DailyStreakPopup';
import NotificationSettings from './NotificationSettings';
import ForumCreation from './ForumCreation';
import './style/NotificationBar.css';


const NotificationBar = ({ onStreakPopupOpen, onStreakPopupClose, onDailyQuestionOpen, username }) => {
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [activeTab, setActiveTab] = useState('reminders');
  const [showSettings, setShowSettings] = useState(false);
  const [showForumCreation, setShowForumCreation] = useState(false);
  const [dailyStreakPopup, setDailyStreakPopup] = useState({ isOpen: false, data: null, username: '' });
  const [unansweredCount, setUnansweredCount] = useState(0);
  const [forums, setForums] = useState([]);
  const [pendingForums, setPendingForums] = useState([]);

  // Get unanswered questions count (daily questions remaining)
  const getUnansweredCount = () => {
    try {
      if (!username || username === 'Player') {
        setUnansweredCount(0);
        return;
      }

      // Get today's daily questions
      const today = new Date().toDateString();
      const dailyQuestions = localStorage.getItem(`daily_questions_${username}_${today}`);
      if (!dailyQuestions) {
        setUnansweredCount(0);
        return;
      }

      const questions = JSON.parse(dailyQuestions);
      const answered = localStorage.getItem(`answered_questions_${username}`);
      const answeredIds = answered ? JSON.parse(answered) : [];

      // Count remaining unanswered daily questions
      const remaining = questions.filter(q => !answeredIds.includes(q.id)).length;
      setUnansweredCount(remaining);
    } catch (error) {
      console.error('Failed to get unanswered count:', error);
      setUnansweredCount(0);
    }
  };

  // Fetch notifications from API
  useEffect(() => {
    fetchNotifications();
    if (username && username !== 'Player') {
      getUnansweredCount();
    }
    
    // Refresh unanswered count periodically
    const interval = username && username !== 'Player' ? setInterval(getUnansweredCount, 3000) : null;
    
    // Listen for daily question close event
    const handleDailyQuestionClose = () => {
      setTimeout(getUnansweredCount, 500);
    };

    // Listen for daily question answered event
    const handleDailyQuestionAnswered = () => {
      setTimeout(getUnansweredCount, 500);
    };
    
    window.addEventListener('dailyQuestionClosed', handleDailyQuestionClose);
    window.addEventListener('dailyQuestionAnswered', handleDailyQuestionAnswered);
    
    return () => {
      if (interval) clearInterval(interval);
      window.removeEventListener('dailyQuestionClosed', handleDailyQuestionClose);
      window.removeEventListener('dailyQuestionAnswered', handleDailyQuestionAnswered);
    };
  }, [username]);

  // Fetch forums when forum tab is active
  useEffect(() => {
    if (activeTab === 'forum') {
      fetchForums();
      fetchPendingForums();
    }
  }, [activeTab]);

  const fetchNotifications = async () => {
    try {
      const response = await fetchInstance('/api/notifications');
      const newNotifications = response.notifications || [];

      // Check for unread streak notification
      const streakNotification = newNotifications.find(
        notif => notif.type === 'streak' && notif.unread
      );

      if (streakNotification) {
        // Make sure we only show popup once per notification (per browser)
        const popupKey = `streak_popup_shown_${streakNotification.id}`;
        const alreadyShown = localStorage.getItem(popupKey);

        if (!alreadyShown) {
          // Parse streak data from notification message
          // Message format: "You earned X points for your Y day streak! Come back tomorrow for Z more points!"
          const messageParts = streakNotification.message.match(
            /earned (\d+) points for your (\d+) day streak! Come back tomorrow for (\d+) more points/
          );

          const currentStreak = messageParts ? parseInt(messageParts[2]) : 1;

          // Get user profile to get proper username
          try {
            const userProfile = await fetchInstance('/api/user/profile');
            setDailyStreakPopup({
              isOpen: true,
              data: {
                current_streak: currentStreak,
                total_streak_score: 0
              },
              username: userProfile.username
            });
            if (onStreakPopupOpen) onStreakPopupOpen();
          } catch (profileError) {
            console.error('Failed to fetch user profile:', profileError);
            // Fallback to localStorage
            const username = localStorage.getItem('username') || 'User';
            setDailyStreakPopup({
              isOpen: true,
              data: {
                current_streak: currentStreak,
                total_streak_score: 0
              },
              username: username
            });
            if (onStreakPopupOpen) onStreakPopupOpen();
          }

          // Remember that we've shown this popup so we don't show again on next Home visit
          localStorage.setItem(popupKey, 'shown');
        }
      }

      setNotifications(newNotifications);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      setNotifications([]);
    }
  };

  const fetchForums = async () => {
    try {
      const response = await fetchInstance('/api/forums');
      setForums(response || []);
    } catch (error) {
      console.error('Failed to fetch forums:', error);
      setForums([]);
    }
  };

  const fetchPendingForums = async () => {
    try {
      const response = await fetchInstance('/api/forums/user/pending');
      setPendingForums(response || []);
    } catch (error) {
      console.error('Failed to fetch pending forums:', error);
      setPendingForums([]);
    }
  };

  const unreadCount = notifications.filter(n => n.unread).length;

  const getFilteredNotifications = () => {
    switch (activeTab) {
      case 'courses':
        return notifications.filter(n =>
          n.type === 'course' ||
          n.type === 'quiz' ||
          n.type === 'study_reminder' ||
          n.type === 'quiz_reminder' ||
          n.type === 'journey_reminder'
        );
      case 'updates':
        return notifications.filter(n => n.type === 'update' || n.type === 'achievement' || n.type === 'forum');
      case 'forum':
        // For forum tab, we'll show actual forums, not notifications
        return [];
      default:
        return notifications;
    }
  };

  const markAsRead = async (id) => {
    try {
      // Update local state immediately for better UX
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, unread: false } : n)
      );

      // Call API to mark as read on server
      await fetchInstance(`/api/notifications/${id}/mark-read`, "POST");
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      // Revert local state on error
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, unread: true } : n)
      );
    }
  };

  const markAllAsRead = async () => {
    try {
      // Update all notifications as read locally
      setNotifications(prev =>
        prev.map(n => ({ ...n, unread: false }))
      );

      // Call API to mark all as read on server
      await fetchInstance('/api/notifications/mark-all-read', "POST");
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
      // For simplicity, we'll leave them as read in UI
    }
  };


  const handleNotificationClick = (notification) => {
    // Mark as read if unread
    if (notification.unread) {
      markAsRead(notification.id);
    }

    // Navigate based on notification type and course_slug
    if (notification.type === "forum" && notification.course_slug) {
      // For forum notifications, course_slug contains the forum_id
      if (notification.course_slug === "forum") {
        // Old notification format - navigate to forum list
        navigate("/forum");
      } else {
        // New format with forum_id - navigate to specific forum
        navigate(`/forum/${notification.course_slug}`);
      }
      setIsExpanded(false); // Close notification panel
    } else if (notification.course_slug) {
      if (notification.course_slug === "journey") {
        // Navigate to learning path (journey) - will auto-select last unlocked lesson
        navigate("/learning?goto=last");
      } else if (notification.course_slug === "education") {
        // Navigate to education section
        navigate("/education");
      } else {
        // Regular course navigation
        navigate(`/education/course/${notification.course_slug}`);
      }
      setIsExpanded(false); // Close notification panel
    }
  };

  const NotificationItem = ({ notification }) => (
    <div
      className={`notification-item ${notification.unread ? 'unread' : 'read'} ${notification.course_slug ? 'clickable' : ''}`}
      onClick={() => handleNotificationClick(notification)}
    >
      <div className="notification-icon">
        <span>{notification.icon}</span>
      </div>
      <div className="notification-content">
        <div className="notification-title">{notification.title}</div>
        <div className="notification-message">{notification.message}</div>
        <div className="notification-time">{notification.time}</div>
      </div>
      <div className="notification-actions">
        {notification.unread ? (
          <button
            className="read-button"
            onClick={(e) => {
              e.stopPropagation(); // Prevent notification click
              markAsRead(notification.id);
            }}
            title="Mark as read"
          >
            ✓
          </button>
        ) : (
          <div className="read-indicator">✓</div>
        )}
      </div>
    </div>
  );

  return (
    <div className="notification-bar-container">
      {/* Notification Button */}
      <button
        className={`notification-toggle ${isExpanded ? 'expanded' : ''} ${unreadCount > 0 ? 'has-unread' : ''}`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <span className="notification-icon-main">🔔</span>
        {unreadCount > 0 && (
          <span className="notification-badge">{unreadCount}</span>
        )}
        <span className="notification-tooltip">Reminders & Notifications</span>
      </button>

      {/* Daily Question Button - always shown */}
      <button
        className="daily-question-toggle"
        onClick={() => {
          if (onDailyQuestionOpen) onDailyQuestionOpen();
          // Refresh unanswered count when opening
          setTimeout(() => {
            getUnansweredCount();
          }, 500);
        }}
      >
        <span className="daily-question-icon">❓</span>
        {unansweredCount > 0 && (
          <span className="daily-question-badge">{unansweredCount}</span>
        )}
      </button>

      {/* Content Creation Button (no hover tooltip) */}
      <button
        className="content-creation-toggle"
        aria-label="Content creation"
        onClick={() => {
          setIsExpanded(false);
          navigate('/content-creation');
        }}
      >
        <span className="content-creation-icon">📝</span>
      </button>

      {/* Teacher-Student Communication Button (no hover tooltip) */}
      <button
        className="teacher-student-toggle"
        aria-label="Teacher-student communication"
        onClick={() => {
          setIsExpanded(false);
          navigate('/teacher-student');
        }}
      >
        <span className="teacher-student-icon">👨‍🏫</span>
      </button>

      {/* Expanded Panel */}
      {isExpanded && (
        <div className="notification-panel">
          <div className="notification-header">
            <div className="header-left">
              <h3>Reminders</h3>
              <div className="header-actions">
                <button
                  className={`mark-all-read-button ${unreadCount === 0 ? 'disabled' : ''}`}
                  onClick={markAllAsRead}
                  disabled={unreadCount === 0}
                  title="Mark all as read"
                >
                  Mark All Read
                </button>
              </div>
            </div>
            <div className="header-right">
              <button
                className="settings-button"
                onClick={() => setShowSettings(true)}
                title="Notification settings"
              >
                ⚙️
              </button>
              <button
                className="close-button"
                onClick={() => setIsExpanded(false)}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="notification-tabs">
            <button
              className={`tab-button ${activeTab === 'reminders' ? 'active' : ''}`}
              onClick={() => setActiveTab('reminders')}
            >
              All
            </button>
            <button
              className={`tab-button ${activeTab === 'courses' ? 'active' : ''}`}
              onClick={() => setActiveTab('courses')}
            >
              Study 📚
            </button>
            <button
              className={`tab-button ${activeTab === 'updates' ? 'active' : ''}`}
              onClick={() => setActiveTab('updates')}
            >
              Updates ✨
            </button>
            <button
              className={`tab-button ${activeTab === 'forum' ? 'active' : ''}`}
              onClick={() => setActiveTab('forum')}
            >
              Forum 💬
            </button>
          </div>

          {/* Forum Tab Actions */}
          {activeTab === 'forum' && (
            <div className="forum-actions">
              <button
                className="create-forum-button"
                onClick={() => setShowForumCreation(true)}
              >
                ➕ Create Discussion
              </button>
              <button
                className="browse-forums-button"
                onClick={() => navigate('/forum')}
              >
                🌐 Browse All Discussions
              </button>
            </div>
          )}

          {/* Content based on active tab */}
          {activeTab === 'forum' ? (
            <div className="forum-main-container">
              <div className="forum-scroll-wrapper">
                <div className="forum-sections-container">
                  {/* Pending Forums Section */}
                  {pendingForums.length > 0 && (
                    <div className="forum-section-pending">
                      <div className="forum-section-header">
                        <span className="forum-section-icon">⏳</span>
                        <span className="forum-section-label">Your Pending Discussions</span>
                        <span className="forum-section-count">({pendingForums.length})</span>
                      </div>
                      <div className="forum-items-list">
                        {pendingForums.map(forum => (
                          <div key={forum.id} className="forum-list-item forum-pending-item">
                            <div className="forum-item-content">
                              <div className="forum-item-title">{forum.title}</div>
                              <div className="forum-item-preview">
                                {forum.content.length > 80
                                  ? `${forum.content.substring(0, 80)}...`
                                  : forum.content
                                }
                              </div>
                              <div className="forum-item-footer">
                                <span className="forum-item-date">
                                  {new Date(forum.created_at).toLocaleDateString()}
                                </span>
                                <span className="forum-item-status">Pending</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Approved Forums Section */}
                  <div className="forum-section-approved">
                    <div className="forum-section-header">
                      <span className="forum-section-icon">💬</span>
                      <span className="forum-section-label">My Discussions</span>
                      <span className="forum-section-count">({forums.filter(f => f.author === username).length})</span>
                    </div>
                    <div className="forum-items-list">
                      {forums.filter(f => f.author === username).length > 0 ? (
                        forums.filter(f => f.author === username).map(forum => (
                          <div key={forum.id} className={`forum-list-item forum-approved-item ${forum.status === 'closed' ? 'forum-closed-item' : ''}`}>
                            <div className="forum-item-content">
                              <div className="forum-item-title">
                                {forum.title}
                                {forum.status === 'closed' && <span className="forum-closed-badge">🔒</span>}
                              </div>
                              <div className="forum-item-preview">
                                {forum.content.length > 120
                                  ? `${forum.content.substring(0, 120)}...`
                                  : forum.content
                                }
                              </div>
                              <div className="forum-item-footer">
                                <span className="forum-item-author">By {forum.author}</span>
                                <span className="forum-item-date">
                                  {new Date(forum.created_at).toLocaleDateString()}
                                </span>
                                {forum.status === 'closed' && <span className="forum-status-closed">Closed</span>}
                              </div>
                            </div>
                            <div className="forum-item-actions-new">
                              <button
                                className="forum-view-btn"
                                onClick={() => navigate(`/forum/${forum.id}`)}
                              >
                                View Discussion
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="forum-empty-state">
                          <div className="empty-icon">💬</div>
                          <div className="empty-text">No discussions yet</div>
                          <div className="empty-subtext">Create your first discussion to get started!</div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Notifications List */
            <div className="notifications-list">
              {getFilteredNotifications().length > 0 ? (
                getFilteredNotifications().map(notification => (
                  <NotificationItem key={notification.id} notification={notification} />
                ))
              ) : (
                <div className="no-notifications">
                  <span>No notifications available</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Daily Streak Popup */}
      <DailyStreakPopup
        isOpen={dailyStreakPopup.isOpen}
        onClose={() => {
          setDailyStreakPopup({ isOpen: false, data: null, username: '' });
          if (onStreakPopupClose) onStreakPopupClose();
        }}
        username={dailyStreakPopup.username}
        streakData={dailyStreakPopup.data}
      />

      {/* Notification Settings */}
      <NotificationSettings
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
      />

      {/* Forum Creation Modal */}
      <ForumCreation
        isOpen={showForumCreation}
        onClose={() => setShowForumCreation(false)}
        onForumCreated={(forum) => {
          // Refresh notifications and pending forums
          fetchNotifications();
          fetchPendingForums();
        }}
      />

    </div>
  );
};

export default NotificationBar;
