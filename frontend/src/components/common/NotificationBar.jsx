// frontend/src/components/common/NotificationBar.jsx

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import fetchInstance from '../../api/fetchInstance';
import NotificationSettings from './NotificationSettings';
import './NotificationBar.css';

const NotificationBar = () => {
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [activeTab, setActiveTab] = useState('reminders');
  const [showSettings, setShowSettings] = useState(false);

  // Fetch notifications from API
  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const response = await fetchInstance('/api/notifications');
        setNotifications(response.notifications || []);
      } catch (error) {
        console.error('Failed to fetch notifications:', error);
        setNotifications([]);
      }
    };

    fetchNotifications();
  }, []);

  const unreadCount = notifications.filter(n => n.unread).length;

  const getFilteredNotifications = () => {
    switch (activeTab) {
      case 'courses':
        return notifications.filter(n => n.type === 'course' || n.type === 'quiz');
      case 'updates':
        return notifications.filter(n => n.type === 'update' || n.type === 'achievement');
      case 'forum':
        return notifications.filter(n => n.type === 'forum');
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

    // Navigate to course if it has course_slug
    if (notification.course_slug) {
      navigate(`/education/course/${notification.course_slug}`);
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

          {/* Notifications List */}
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
        </div>
      )}

      {/* Settings Modal */}
      <NotificationSettings
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
      />
    </div>
  );
};

export default NotificationBar;
