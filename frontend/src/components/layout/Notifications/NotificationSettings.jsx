// frontend/src/components/layout/Notifications/NotificationSettings.jsx

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import fetchInstance from '../../../api/fetchInstance';
import { STORAGE_KEYS } from '../../../constants/constants';
import './style/NotificationSettings.css';

const NotificationSettings = ({ isOpen, onClose }) => {
  const [settings, setSettings] = useState({
    enable_quiz_reminders: true,
    quiz_reminder_frequency: 7,
    enable_course_reminders: true,
    course_reminder_frequency: 3,
    enable_community_notifications: true,
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchSettings();
    }
  }, [isOpen]);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const response = await fetchInstance('/api/user/profile');
      setSettings({
        enable_quiz_reminders: response.enable_quiz_reminders ?? true,
        quiz_reminder_frequency: response.quiz_reminder_frequency ?? 7,
        enable_course_reminders: response.enable_course_reminders ?? true,
        course_reminder_frequency: response.course_reminder_frequency ?? 3,
        enable_community_notifications: response.enable_community_notifications ?? true,
      });
    } catch (error) {
      console.error('Failed to fetch notification settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const updated = await fetchInstance('/api/user/profile', 'PUT', settings);
      try {
        const existing = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
        const merged = existing ? { ...JSON.parse(existing), ...updated } : updated;
        localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(merged));
      } catch {
        localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(updated));
      }
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
      }, 2000);
    } catch (error) {
      console.error('Failed to save notification settings:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen) return null;

  const modal = (
    <div className="notification-settings-overlay" onClick={handleOverlayClick}>
      <div className="notification-settings-modal">
        <div className="settings-header">
          <h3>Notification Settings</h3>
          <button className="settings-close-btn" onClick={onClose} aria-label="Close settings">
            {'\u00D7'}
          </button>
        </div>

        {loading ? (
          <div className="settings-loading">Loading...</div>
        ) : (
          <div className="settings-content">
            <div className="setting-group">
              <div className="setting-item">
                <label className="setting-label">
                  <input
                    type="checkbox"
                    checked={settings.enable_quiz_reminders}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        enable_quiz_reminders: e.target.checked,
                      }))
                    }
                  />
                  Quiz Reminders
                </label>
              </div>

              <div className={`setting-item frequency ${!settings.enable_quiz_reminders ? 'disabled' : ''}`}>
                <label>
                  Frequency: Every {settings.quiz_reminder_frequency} day
                  {settings.quiz_reminder_frequency !== 1 ? 's' : ''}
                </label>
                <div className="frequency-buttons">
                  {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                    <button
                      key={day}
                      className={`frequency-btn ${day === settings.quiz_reminder_frequency ? 'active' : ''}`}
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          quiz_reminder_frequency: day,
                        }))
                      }
                      disabled={!settings.enable_quiz_reminders}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="setting-group">
              <div className="setting-item">
                <label className="setting-label">
                  <input
                    type="checkbox"
                    checked={settings.enable_course_reminders}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        enable_course_reminders: e.target.checked,
                      }))
                    }
                  />
                  Study Reminders
                </label>
              </div>

              <div className={`setting-item frequency ${!settings.enable_course_reminders ? 'disabled' : ''}`}>
                <label>
                  Frequency: Every {settings.course_reminder_frequency} day
                  {settings.course_reminder_frequency !== 1 ? 's' : ''}
                </label>
                <div className="frequency-buttons">
                  {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                    <button
                      key={day}
                      className={`frequency-btn ${day === settings.course_reminder_frequency ? 'active' : ''}`}
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          course_reminder_frequency: day,
                        }))
                      }
                      disabled={!settings.enable_course_reminders}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="setting-group">
              <div className="setting-item">
                <label className="setting-label">
                  <input
                    type="checkbox"
                    checked={settings.enable_community_notifications}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        enable_community_notifications: e.target.checked,
                      }))
                    }
                  />
                  Community Notifications
                </label>
              </div>
            </div>
          </div>
        )}

        <div className="settings-footer">
          {saved ? (
            <div className="settings-saved">
              <span className="saved-icon">{'\u2713'}</span>
              <span className="saved-text">Settings Saved!</span>
            </div>
          ) : (
            <button className="settings-save-btn" onClick={saveSettings} disabled={saving}>
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

export default NotificationSettings;
