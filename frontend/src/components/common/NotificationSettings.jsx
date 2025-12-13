// frontend/src/components/common/NotificationSettings.jsx

import React, { useState, useEffect } from 'react';
import fetchInstance from '../../api/fetchInstance';
import './NotificationSettings.css';

const NotificationSettings = ({ isOpen, onClose }) => {
  const [settings, setSettings] = useState({
    enable_course_reminders: true,
    enable_quiz_reminders: true,
    enable_achievement_notifications: true,
    enable_system_updates: true,
    course_reminder_frequency: 3,
    quiz_reminder_frequency: 7,
    max_daily_notifications: 3
  });
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  useEffect(() => {
    if (isOpen) {
      fetchSettings();
    }
  }, [isOpen]);

  const fetchSettings = async () => {
    try {
      const response = await fetchInstance('/api/settings');
      setSettings(response);
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    }
  };

  const updateSetting = async (key, value) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);

    try {
      setSaveStatus('saving');
      await fetchInstance('/api/settings', "PUT", { [key]: value });
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus(null), 1500);
    } catch (error) {
      console.error('Failed to update setting:', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(null), 2000);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="settings-modal-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h3>🔔 Notification Settings</h3>
          {saveStatus && (
            <div className={`save-indicator ${saveStatus}`}>
              {saveStatus === 'saving' && '⏳'}
              {saveStatus === 'saved' && '✅'}
              {saveStatus === 'error' && '❌'}
            </div>
          )}
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="settings-content">
          {/* Notification Types */}
          <div className="settings-section">
            <h4>Notification Types</h4>

            <div className="setting-row">
              <div className="setting-info">
                <span className="setting-icon">📚</span>
                <div>
                  <span className="setting-name">Course Reminders</span>
                  <span className="setting-desc">Remind me to study courses</span>
                </div>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={settings.enable_course_reminders}
                  onChange={(e) => updateSetting('enable_course_reminders', e.target.checked)}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>

            <div className="setting-row">
              <div className="setting-info">
                <span className="setting-icon">🧠</span>
                <div>
                  <span className="setting-name">Quiz Reminders</span>
                  <span className="setting-desc">Remind me to take quizzes</span>
                </div>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={settings.enable_quiz_reminders}
                  onChange={(e) => updateSetting('enable_quiz_reminders', e.target.checked)}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>

            <div className="setting-row">
              <div className="setting-info">
                <span className="setting-icon">🏆</span>
                <div>
                  <span className="setting-name">Achievements</span>
                  <span className="setting-desc">Celebrate my progress</span>
                </div>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={settings.enable_achievement_notifications}
                  onChange={(e) => updateSetting('enable_achievement_notifications', e.target.checked)}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>

            <div className="setting-row">
              <div className="setting-info">
                <span className="setting-icon">✨</span>
                <div>
                  <span className="setting-name">System Updates</span>
                  <span className="setting-desc">Platform updates & features</span>
                </div>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={settings.enable_system_updates}
                  onChange={(e) => updateSetting('enable_system_updates', e.target.checked)}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>
          </div>

          {/* Frequency Settings */}
          <div className="settings-section">
            <h4>Reminder Frequency</h4>

            <div className="setting-row">
              <div className="setting-info">
                <span className="setting-icon">📅</span>
                <div>
                  <span className="setting-name">Course Reminders</span>
                  <span className="setting-desc">Days between reminders</span>
                </div>
              </div>
              <div className="slider-group">
                <input
                  type="range"
                  min="1"
                  max="7"
                  value={settings.course_reminder_frequency}
                  onChange={(e) => updateSetting('course_reminder_frequency', parseInt(e.target.value))}
                  className="setting-slider"
                />
                <span className="slider-value">{settings.course_reminder_frequency}d</span>
              </div>
            </div>

            <div className="setting-row">
              <div className="setting-info">
                <span className="setting-icon">📅</span>
                <div>
                  <span className="setting-name">Quiz Reminders</span>
                  <span className="setting-desc">Days between reminders</span>
                </div>
              </div>
              <div className="slider-group">
                <input
                  type="range"
                  min="1"
                  max="14"
                  value={settings.quiz_reminder_frequency}
                  onChange={(e) => updateSetting('quiz_reminder_frequency', parseInt(e.target.value))}
                  className="setting-slider"
                />
                <span className="slider-value">{settings.quiz_reminder_frequency}d</span>
              </div>
            </div>
          </div>

          {/* Daily Limit */}
          <div className="settings-section">
            <h4>Daily Limits</h4>

            <div className="setting-row">
              <div className="setting-info">
                <span className="setting-icon">🔔</span>
                <div>
                  <span className="setting-name">Max Notifications</span>
                  <span className="setting-desc">Per day</span>
                </div>
              </div>
              <div className="slider-group">
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={settings.max_daily_notifications}
                  onChange={(e) => updateSetting('max_daily_notifications', parseInt(e.target.value))}
                  className="setting-slider"
                />
                <span className="slider-value">{settings.max_daily_notifications}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationSettings;
