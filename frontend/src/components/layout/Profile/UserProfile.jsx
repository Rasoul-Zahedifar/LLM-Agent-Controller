// frontend/src/components/layout/Profile/UserProfile.jsx

import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ProfileAvatarEditor from '../../common/ProfileAvatarEditor';
import ProfileLearningForm from './ProfileLearningForm';
import ProfileNotificationsForm from './ProfileNotificationsForm';
import { useUserProfile } from '../../../hooks/useUserProfile';
import { clearUserSession, ROUTES } from '../../../constants/constants';
import './Profile.css';

const formatMemberSince = (iso) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
};

const UserProfile = () => {
  const navigate = useNavigate();
  const { profile, loading, loadProfile, updateProfile, changePassword } = useUserProfile();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [learningSaving, setLearningSaving] = useState(false);
  const [learningSaved, setLearningSaved] = useState(false);

  const [notifSaving, setNotifSaving] = useState(false);
  const [notifSaved, setNotifSaved] = useState(false);

  useEffect(() => {
    loadProfile().catch(() => {});
  }, [loadProfile]);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 4) {
      setPasswordError('New password must be at least 4 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPasswordSuccess('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const detail = err?.body?.detail;
      setPasswordError(typeof detail === 'string' ? detail : 'Failed to update password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleLearningSave = async (payload) => {
    setLearningSaving(true);
    setLearningSaved(false);
    try {
      await updateProfile(payload);
      setLearningSaved(true);
      setTimeout(() => setLearningSaved(false), 2500);
    } catch {
      // error surfaced via hook if needed
    } finally {
      setLearningSaving(false);
    }
  };

  const handleNotificationsSave = async (payload) => {
    setNotifSaving(true);
    setNotifSaved(false);
    try {
      await updateProfile(payload);
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 2500);
    } catch {
      // silent
    } finally {
      setNotifSaving(false);
    }
  };

  const handleLogout = () => {
    clearUserSession();
    navigate(ROUTES.LOGIN);
  };

  if (loading && !profile) {
    return (
      <div className="profile-page">
        <div className="profile-container profile-loading">Loading profile...</div>
      </div>
    );
  }

  const notificationSettings = profile
    ? {
        enable_quiz_reminders: profile.enable_quiz_reminders ?? true,
        quiz_reminder_frequency: profile.quiz_reminder_frequency ?? 7,
        enable_course_reminders: profile.enable_course_reminders ?? true,
        course_reminder_frequency: profile.course_reminder_frequency ?? 3,
        enable_community_notifications: profile.enable_community_notifications ?? true,
      }
    : null;

  return (
    <div className="profile-page">
      <div className="profile-container">
        <Link to={ROUTES.HOME} className="profile-back-link">
          ← Back to Home
        </Link>

        <div className="profile-header-card">
          <ProfileAvatarEditor username={profile?.username} size={96} />
          <div className="profile-header-info">
            <h1>{profile?.username || 'User'}</h1>
            <div className="profile-meta">
              <span>Member since {formatMemberSince(profile?.created_at)}</span>
              {profile?.is_teacher ? <span className="profile-badge">Teacher</span> : null}
            </div>
          </div>
        </div>

        <section className="profile-section">
          <h2>Account</h2>
          <p className="profile-section-desc">
            Your account uses a username to sign in. Email is not used in this application.
          </p>
          <div className="profile-field">
            <label htmlFor="profile-username">Username</label>
            <input id="profile-username" type="text" value={profile?.username || ''} disabled />
          </div>
        </section>

        <section className="profile-section">
          <h2>Change password</h2>
          <p className="profile-section-desc">Update your login password.</p>
          <form onSubmit={handlePasswordSubmit}>
            <div className="profile-field">
              <label htmlFor="current-password">Current password</label>
              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            <div className="profile-field">
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
            <div className="profile-field">
              <label htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
            {passwordError ? <p className="profile-error">{passwordError}</p> : null}
            {passwordSuccess ? <p className="profile-success">{passwordSuccess}</p> : null}
            <div className="profile-section-actions">
              <button type="submit" className="profile-btn profile-btn--primary" disabled={passwordSaving}>
                {passwordSaving ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </form>
        </section>

        <section className="profile-section">
          <h2>Learning profile</h2>
          <p className="profile-section-desc">Education level, courses, interests, and 3D avatars.</p>
          {profile ? (
            <ProfileLearningForm
              profile={profile}
              onSave={handleLearningSave}
              saving={learningSaving}
              saved={learningSaved}
            />
          ) : null}
        </section>

        <section className="profile-section">
          <h2>Notifications</h2>
          <p className="profile-section-desc">Manage quiz, study, and community reminders.</p>
          {notificationSettings ? (
            <ProfileNotificationsForm
              settings={notificationSettings}
              onSave={handleNotificationsSave}
              saving={notifSaving}
              saved={notifSaved}
            />
          ) : null}
        </section>

        <div className="profile-footer-actions">
          <button type="button" className="profile-btn profile-btn--danger" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;
