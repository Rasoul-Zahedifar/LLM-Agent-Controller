// frontend/src/components/layout/AdminPanel/AdminNotifications.jsx

import React, { useState } from 'react';
import { API_BASE_URL } from '../../../constants/api.constants';
import './style/AdminNotifications.css';

const AdminNotifications = () => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [courseSlug, setCourseSlug] = useState('');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ sent: 0, lastSent: null });

  const sendToAllUsers = async () => {
    if (!title.trim() || !message.trim()) return;

    setLoading(true);
    try {
      const adminToken = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/send-update`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          icon: '📢',
          course_slug: courseSlug.trim() || null
        })
      });

      if (response.ok) {
        const result = await response.json();
        setStats({
          sent: result.notifications_created,
          lastSent: new Date().toLocaleString()
        });

        // Clear form
        setTitle('');
        setMessage('');
        setCourseSlug('');

        alert(`✅ Notification sent to ${result.users_notified} users!`);
      } else {
        alert('❌ Failed to send notification');
      }
    } catch (error) {
      console.error('Failed to send notification:', error);
      alert('❌ Failed to send notification');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="notifications-container">
      <div className="notifications-header">
        <h2 className="notifications-title">
          Send Notifications
        </h2>
        <p className="notifications-subtitle">
          Send update notifications to all users
        </p>
      </div>

      {/* Stats */}
      {(stats.sent > 0 || stats.lastSent) && (
        <div className="notifications-stats">
          <h3 className="notifications-stats-title">
            📊 Last Notification Stats
          </h3>
          <div className="notifications-stats-content">
            <div className="notifications-stats-item">
              <div className="notifications-stats-label">Users Notified</div>
              <div className="notifications-stats-value">{stats.sent}</div>
            </div>
            <div className="notifications-stats-item">
              <div className="notifications-stats-label">Last Sent</div>
              <div className="notifications-stats-value">{stats.lastSent}</div>
            </div>
          </div>
        </div>
      )}

      {/* Form */}
      <div className="notifications-form">
        <h3 className="notifications-form-title">📢 Create New Notification</h3>

        <div className="notifications-form-grid">
          <div className="notifications-form-group notifications-form-group-full">
            <label className="notifications-label notifications-label-required">
              Notification Title
            </label>
            <input
              type="text"
              placeholder="e.g., New Feature Released!"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="notifications-input"
            />
          </div>

          <div className="notifications-form-group notifications-form-group-full">
            <label className="notifications-label notifications-label-required">
              Message
            </label>
            <textarea
              placeholder="Describe the update or announcement..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="notifications-textarea"
            />
          </div>

          <div className="notifications-form-group">
            <label className="notifications-label">
              Course Link (optional)
            </label>
            <input
              type="text"
              placeholder="e.g., lesson-1"
              value={courseSlug}
              onChange={(e) => setCourseSlug(e.target.value)}
              className="notifications-input"
            />
          </div>

          <div className="notifications-submit-section">
            <button
              onClick={sendToAllUsers}
              disabled={loading || !title.trim() || !message.trim()}
              className={`notifications-submit-btn ${loading ? 'loading' : ''}`}
            >
              {loading ? '🚀 Sending...' : '📤 Send to All Users'}
            </button>
          </div>
        </div>

        {/* Success Message */}
        {stats.sent > 0 && !loading && (
          <div className="notifications-success">
            <p className="notifications-success-text">
              ✅ Notification sent successfully to {stats.sent} users!
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminNotifications;
