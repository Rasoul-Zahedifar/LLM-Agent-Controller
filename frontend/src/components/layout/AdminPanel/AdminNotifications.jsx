// frontend/src/components/layout/AdminPanel/AdminNotifications.jsx

import React, { useState } from 'react';

const AdminNotifications = () => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [icon, setIcon] = useState('📢');
  const [courseSlug, setCourseSlug] = useState('');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ sent: 0, lastSent: null });

  const sendToAllUsers = async () => {
    if (!title.trim() || !message.trim()) return;

    setLoading(true);
    try {
      const adminToken = localStorage.getItem('admin_token');
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/admin/send-update`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          icon: icon.trim() || '📢',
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
        setIcon('📢');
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
    <div style={{ padding: '20px' }}>
      <div style={{ marginBottom: '30px' }}>
        <h2 style={{
          margin: '0 0 10px 0',
          color: 'white',
          fontSize: '24px',
          fontWeight: '600'
        }}>
          📢 Send Notifications
        </h2>
        <p style={{ margin: 0, color: 'rgba(255, 255, 255, 0.7)' }}>
          Send update notifications to all users
        </p>
      </div>

      {/* Stats */}
      {(stats.sent > 0 || stats.lastSent) && (
        <div style={{
          background: 'rgba(102, 126, 234, 0.1)',
          border: '1px solid rgba(102, 126, 234, 0.3)',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '30px'
        }}>
          <h3 style={{ margin: '0 0 15px 0', color: 'white', fontSize: '18px' }}>
            📊 Last Notification Stats
          </h3>
          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            <div style={{ color: 'white' }}>
              <strong>Users Notified:</strong> {stats.sent}
            </div>
            <div style={{ color: 'white' }}>
              <strong>Last Sent:</strong> {stats.lastSent}
            </div>
          </div>
        </div>
      )}

      {/* Form */}
      <div style={{
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '16px',
        padding: '30px'
      }}>
        <div style={{ marginBottom: '20px' }}>
          <label style={{
            display: 'block',
            marginBottom: '8px',
            color: 'white',
            fontWeight: '500',
            fontSize: '14px'
          }}>
            Notification Title *
          </label>
          <input
            type="text"
            placeholder="e.g., New Feature Released!"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              border: '2px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              background: 'rgba(255, 255, 255, 0.05)',
              color: 'white',
              fontSize: '16px',
              outline: 'none',
              transition: 'border-color 0.3s ease'
            }}
            onFocus={(e) => e.target.style.borderColor = 'rgba(102, 126, 234, 0.5)'}
            onBlur={(e) => e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)'}
          />
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{
            display: 'block',
            marginBottom: '8px',
            color: 'white',
            fontWeight: '500',
            fontSize: '14px'
          }}>
            Message *
          </label>
          <textarea
            placeholder="Describe the update or announcement..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            style={{
              width: '100%',
              padding: '12px 16px',
              border: '2px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              background: 'rgba(255, 255, 255, 0.05)',
              color: 'white',
              fontSize: '16px',
              outline: 'none',
              resize: 'vertical',
              transition: 'border-color 0.3s ease'
            }}
            onFocus={(e) => e.target.style.borderColor = 'rgba(102, 126, 234, 0.5)'}
            onBlur={(e) => e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)'}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '30px' }}>
          <div>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              color: 'white',
              fontWeight: '500',
              fontSize: '14px'
            }}>
              Icon
            </label>
            <input
              type="text"
              placeholder="📢"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 16px',
                border: '2px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                background: 'rgba(255, 255, 255, 0.05)',
                color: 'white',
                fontSize: '16px',
                outline: 'none',
                transition: 'border-color 0.3s ease'
              }}
              onFocus={(e) => e.target.style.borderColor = 'rgba(102, 126, 234, 0.5)'}
              onBlur={(e) => e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)'}
            />
          </div>

          <div>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              color: 'white',
              fontWeight: '500',
              fontSize: '14px'
            }}>
              Course Link (optional)
            </label>
            <input
              type="text"
              placeholder="e.g., lesson-1"
              value={courseSlug}
              onChange={(e) => setCourseSlug(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 16px',
                border: '2px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                background: 'rgba(255, 255, 255, 0.05)',
                color: 'white',
                fontSize: '16px',
                outline: 'none',
                transition: 'border-color 0.3s ease'
              }}
              onFocus={(e) => e.target.style.borderColor = 'rgba(102, 126, 234, 0.5)'}
              onBlur={(e) => e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)'}
            />
          </div>
        </div>

        <button
          onClick={sendToAllUsers}
          disabled={loading || !title.trim() || !message.trim()}
          style={{
            width: '100%',
            padding: '16px',
            background: loading ?
              'rgba(102, 126, 234, 0.5)' :
              'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            border: 'none',
            borderRadius: '12px',
            fontSize: '18px',
            fontWeight: '600',
            cursor: loading ? 'not-allowed' : 'pointer',
            transition: 'all 0.3s ease',
            boxShadow: '0 8px 25px rgba(102, 126, 234, 0.3)',
            transform: loading ? 'none' : 'translateY(0)'
          }}
          onMouseEnter={(e) => {
            if (!loading) {
              e.target.style.transform = 'translateY(-2px)';
              e.target.style.boxShadow = '0 12px 35px rgba(102, 126, 234, 0.4)';
            }
          }}
          onMouseLeave={(e) => {
            if (!loading) {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = '0 8px 25px rgba(102, 126, 234, 0.3)';
            }
          }}
        >
          {loading ? '🚀 Sending...' : '📤 Send to All Users'}
        </button>
      </div>
    </div>
  );
};

export default AdminNotifications;
