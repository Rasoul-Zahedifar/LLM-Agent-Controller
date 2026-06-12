// frontend/src/components/layout/Profile/ProfileNotificationsForm.jsx

import React, { useState } from 'react';

const ProfileNotificationsForm = ({ settings, onChange, onSave, saving, saved }) => {
  const [local, setLocal] = useState(settings);

  React.useEffect(() => {
    setLocal(settings);
  }, [settings]);

  const update = (patch) => {
    const next = { ...local, ...patch };
    setLocal(next);
    onChange?.(next);
  };

  return (
    <div className="profile-notifications-form">
      <div className="profile-setting-group">
        <label className="profile-checkbox-label">
          <input
            type="checkbox"
            checked={local.enable_quiz_reminders}
            onChange={(e) => update({ enable_quiz_reminders: e.target.checked })}
          />
          Quiz reminders
        </label>
        <div className={`profile-frequency-row ${!local.enable_quiz_reminders ? 'disabled' : ''}`}>
          <span>Every {local.quiz_reminder_frequency} day{local.quiz_reminder_frequency !== 1 ? 's' : ''}</span>
          <div className="profile-frequency-btns">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <button
                key={day}
                type="button"
                className={`profile-frequency-btn ${day === local.quiz_reminder_frequency ? 'active' : ''}`}
                disabled={!local.enable_quiz_reminders}
                onClick={() => update({ quiz_reminder_frequency: day })}
              >
                {day}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="profile-setting-group">
        <label className="profile-checkbox-label">
          <input
            type="checkbox"
            checked={local.enable_course_reminders}
            onChange={(e) => update({ enable_course_reminders: e.target.checked })}
          />
          Study reminders
        </label>
        <div className={`profile-frequency-row ${!local.enable_course_reminders ? 'disabled' : ''}`}>
          <span>Every {local.course_reminder_frequency} day{local.course_reminder_frequency !== 1 ? 's' : ''}</span>
          <div className="profile-frequency-btns">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <button
                key={day}
                type="button"
                className={`profile-frequency-btn ${day === local.course_reminder_frequency ? 'active' : ''}`}
                disabled={!local.enable_course_reminders}
                onClick={() => update({ course_reminder_frequency: day })}
              >
                {day}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="profile-setting-group">
        <label className="profile-checkbox-label">
          <input
            type="checkbox"
            checked={local.enable_community_notifications}
            onChange={(e) => update({ enable_community_notifications: e.target.checked })}
          />
          Community notifications
        </label>
      </div>

      <div className="profile-section-actions">
        {saved ? (
          <span className="profile-saved-msg">Settings saved</span>
        ) : (
          <button type="button" className="profile-btn profile-btn--primary" onClick={() => onSave(local)} disabled={saving}>
            {saving ? 'Saving...' : 'Save notifications'}
          </button>
        )}
      </div>
    </div>
  );
};

export default ProfileNotificationsForm;
