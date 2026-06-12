// frontend/src/components/layout/Notifications/NotificationBar.jsx

import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import fetchInstance from '../../../api/fetchInstance';
import { STORAGE_KEYS } from '../../../constants/storage.constants';
import DailyStreakPopup from './DailyStreakPopup';
import NotificationSettings from './NotificationSettings';
import './style/NotificationBar.css';

const NotificationBar = ({ onStreakPopupOpen, onStreakPopupClose }) => {
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [activeTab, setActiveTab] = useState('reminders');
  const [showSettings, setShowSettings] = useState(false);
  const [dailyStreakPopup, setDailyStreakPopup] = useState({ isOpen: false, data: null, username: '' });

  const hasAuthToken = useCallback(() => {
    const userToken = localStorage.getItem(STORAGE_KEYS.TOKEN);
    const adminToken = localStorage.getItem('admin_token');
    return Boolean(userToken || adminToken);
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!hasAuthToken()) {
      setNotifications([]);
      return;
    }

    try {
      const response = await fetchInstance('/api/notifications');
      const newNotifications = response.notifications || [];

      const streakNotification = newNotifications.find((notif) => notif.type === 'streak' && notif.unread);

      if (streakNotification) {
        const popupKey = `streak_popup_shown_${streakNotification.id}`;
        const alreadyShown = localStorage.getItem(popupKey);

        if (!alreadyShown) {
          const messageParts = streakNotification.message.match(
            /earned (\d+) points for your (\d+) day streak! Come back tomorrow for (\d+) more points/
          );

          const currentStreak = messageParts ? parseInt(messageParts[2], 10) : 1;

          try {
            const userProfile = await fetchInstance('/api/user/profile');
            setDailyStreakPopup({
              isOpen: true,
              data: {
                current_streak: currentStreak,
                total_streak_score: 0,
              },
              username: userProfile.username,
            });
            if (onStreakPopupOpen) {
              onStreakPopupOpen();
            }
          } catch (profileError) {
            console.error('Failed to fetch user profile:', profileError);
            const fallbackUsername = localStorage.getItem('username') || 'User';
            setDailyStreakPopup({
              isOpen: true,
              data: {
                current_streak: currentStreak,
                total_streak_score: 0,
              },
              username: fallbackUsername,
            });
            if (onStreakPopupOpen) {
              onStreakPopupOpen();
            }
          }

          localStorage.setItem(popupKey, 'shown');
        }
      }

      setNotifications(newNotifications);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      setNotifications([]);
    }
  }, [hasAuthToken, onStreakPopupOpen]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === STORAGE_KEYS.TOKEN || event.key === 'admin_token') {
        if (!hasAuthToken()) {
          setNotifications([]);
          setIsExpanded(false);
          setShowSettings(false);
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [hasAuthToken]);

  useEffect(() => {
    const openPanel = () => {
      setIsExpanded(true);
      fetchNotifications();
    };

    const openSettings = () => {
      setIsExpanded(true);
      setShowSettings(true);
      fetchNotifications();
    };

    window.addEventListener('notifications:open-panel', openPanel);
    window.addEventListener('notifications:open-settings', openSettings);
    return () => {
      window.removeEventListener('notifications:open-panel', openPanel);
      window.removeEventListener('notifications:open-settings', openSettings);
    };
  }, [fetchNotifications]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const getFilteredNotifications = () => {
    switch (activeTab) {
      case 'courses':
        return notifications.filter(
          (n) =>
            n.type === 'course' ||
            n.type === 'quiz' ||
            n.type === 'study_reminder' ||
            n.type === 'quiz_reminder' ||
            n.type === 'journey_reminder'
        );
      case 'updates':
        return notifications.filter((n) => n.type === 'update' || n.type === 'achievement' || n.type === 'forum');
      default:
        return notifications;
    }
  };

  const markAsRead = async (id) => {
    try {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
      await fetchInstance(`/api/notifications/${id}/mark-read`, 'POST');
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: true } : n)));
    }
  };

  const markAllAsRead = async () => {
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
      await fetchInstance('/api/notifications/mark-all-read', 'POST');
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const handleNotificationClick = (notification) => {
    if (notification.unread) {
      markAsRead(notification.id);
    }

    if (notification.type === 'forum' && notification.course_slug) {
      if (notification.course_slug === 'forum') {
        navigate('/forum');
      } else {
        navigate(`/forum/${notification.course_slug}`);
      }
      setIsExpanded(false);
      return;
    }

    if (!notification.course_slug) {
      return;
    }

    if (notification.course_slug === 'journey') {
      navigate('/learning?goto=last');
    } else if (notification.course_slug === 'education') {
      navigate('/education');
    } else {
      navigate(`/education/course/${notification.course_slug}`);
    }
    setIsExpanded(false);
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
              e.stopPropagation();
              markAsRead(notification.id);
            }}
            title="Mark as read"
          >
            {'\u2713'}
          </button>
        ) : (
          <div className="read-indicator">{'\u2713'}</div>
        )}
      </div>
    </div>
  );

  return (
    <div className="notification-bar-container">
      <button
        className={`notification-toggle ${isExpanded ? 'expanded' : ''} ${unreadCount > 0 ? 'has-unread' : ''}`}
        onClick={() => setIsExpanded((prev) => !prev)}
      >
        <span className="notification-icon-main">{'\u{1F514}'}</span>
        {unreadCount > 0 ? <span className="notification-badge">{unreadCount}</span> : null}
        <span className="notification-tooltip">Reminders &amp; Notifications</span>
      </button>

      {isExpanded ? (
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
              <button className="settings-button" onClick={() => setShowSettings(true)} title="Notification settings">
                {'\u2699\uFE0F'}
              </button>
              <button className="close-button" onClick={() => setIsExpanded(false)}>
                {'\u2715'}
              </button>
            </div>
          </div>

          <div className="notification-tabs">
            <button
              className={`tab-button ${activeTab === 'reminders' ? 'active' : ''}`}
              onClick={() => setActiveTab('reminders')}
            >
              All
            </button>
            <button className={`tab-button ${activeTab === 'courses' ? 'active' : ''}`} onClick={() => setActiveTab('courses')}>
              Study
            </button>
            <button className={`tab-button ${activeTab === 'updates' ? 'active' : ''}`} onClick={() => setActiveTab('updates')}>
              Updates
            </button>
          </div>

          <div className="notifications-list">
            {getFilteredNotifications().length > 0 ? (
              getFilteredNotifications().map((notification) => (
                <NotificationItem key={notification.id} notification={notification} />
              ))
            ) : (
              <div className="no-notifications">
                <span>No notifications available</span>
              </div>
            )}
          </div>
        </div>
      ) : null}

      <DailyStreakPopup
        isOpen={dailyStreakPopup.isOpen}
        onClose={() => {
          setDailyStreakPopup({ isOpen: false, data: null, username: '' });
          if (onStreakPopupClose) {
            onStreakPopupClose();
          }
        }}
        username={dailyStreakPopup.username}
        streakData={dailyStreakPopup.data}
      />

      <NotificationSettings isOpen={showSettings} onClose={() => setShowSettings(false)} />
    </div>
  );
};

export default NotificationBar;
