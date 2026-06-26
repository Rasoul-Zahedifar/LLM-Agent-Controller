// frontend/src/components/layout/AdminPanel/Users.jsx
import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../../constants/api.constants';
import { LESSONS as DEFAULT_LESSONS } from '../../../constants/learningPath.constants';
import { ALL_INTERESTS, ONBOARDING_COURSES } from '../../../constants/onboarding.constants';
import UserAvatarCircle from '../../common/UserAvatarCircle';
import './style/Users.css';

const Users = ({ users, onUsersChange }) => {
  const [expandedUsers, setExpandedUsers] = useState(new Set());
  const [userDetails, setUserDetails] = useState({});
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deactivateConfirm, setDeactivateConfirm] = useState(null);
  const [teacherConfirm, setTeacherConfirm] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(new Set());

  // Edit mode states
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editConfirm, setEditConfirm] = useState(null);
  const [resetConfirm, setResetConfirm] = useState(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [journeyLessons, setJourneyLessons] = useState(
    DEFAULT_LESSONS.map((lesson, index) => ({
      id: lesson.id,
      title: lesson.title,
      topic: lesson.topic || '',
      order: index + 1,
      active: true,
    }))
  );

  // Get admin token from localStorage
  const getAdminToken = () => localStorage.getItem('admin_token');

  const loadJourneyLessons = async () => {
    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/journey-lessons`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) return;

      const lessons = await response.json();
      if (!Array.isArray(lessons)) return;

      const normalizedLessons = lessons
        .map((lesson, index) => ({
          id: String(lesson?.course_slug || lesson?.id || '').trim(),
          title: String(lesson?.title || lesson?.course_slug || `Lesson ${index + 1}`).trim(),
          topic: String(lesson?.topic || '').trim(),
          order: typeof lesson?.order === 'number' ? lesson.order : index + 1,
          active: lesson?.active !== false,
        }))
        .filter((lesson) => lesson.id)
        .sort((a, b) => a.order - b.order);

      if (normalizedLessons.length > 0) {
        setJourneyLessons(normalizedLessons);
      }
    } catch (error) {
      console.error('Error loading journey lessons:', error);
    }
  };

  useEffect(() => {
    loadJourneyLessons();
  }, []);

  // Toggle user expansion
  const toggleUserExpansion = async (userId) => {
    const newExpanded = new Set(expandedUsers);

    if (expandedUsers.has(userId)) {
      newExpanded.delete(userId);
    } else {
      newExpanded.add(userId);
      // Load user details if not already loaded
      if (!userDetails[userId]) {
        await loadUserDetails(userId);
      }
    }

    setExpandedUsers(newExpanded);
  };

  // Load detailed user information
  const loadUserDetails = async (userId) => {
    setLoadingDetails(prev => new Set(prev).add(userId));

    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/details`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const details = await response.json();
        setUserDetails(prev => ({ ...prev, [userId]: details }));
      }
    } catch (error) {
      console.error('Error loading user details:', error);
    } finally {
      setLoadingDetails(prev => {
        const newSet = new Set(prev);
        newSet.delete(userId);
        return newSet;
      });
    }
  };

  // Handle user deactivation/activation
  const handleToggleUserStatus = async (userId) => {
    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/toggle-status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        // Refresh the page to show updated status
        window.location.reload(); // Simple refresh for now
      } else {
        alert('Error changing user status');
      }
    } catch (error) {
      console.error('Error changing user status:', error);
      alert('Error changing user status');
    } finally {
      setDeactivateConfirm(null);
    }
  };

  const handleToggleTeacherStatus = async (userId) => {
    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/toggle-teacher`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const payload = await response.json();
        const nextIsTeacher = Boolean(payload?.is_teacher);

        if (typeof onUsersChange === 'function') {
          onUsersChange((prevUsers) => (
            Array.isArray(prevUsers)
              ? prevUsers.map((user) => (
                user.id === userId
                  ? { ...user, is_teacher: nextIsTeacher }
                  : user
              ))
              : prevUsers
          ));
        }

        setUserDetails((prev) => (
          prev[userId]
            ? {
              ...prev,
              [userId]: {
                ...prev[userId],
                is_teacher: nextIsTeacher,
              },
            }
            : prev
        ));
      } else {
        alert('Error changing teacher access');
      }
    } catch (error) {
      console.error('Error changing teacher access:', error);
      alert('Error changing teacher access');
    } finally {
      setTeacherConfirm(null);
    }
  };

  // Start editing user
  const startEditing = async (user) => {
    // Ensure user details are loaded before editing
    if (!userDetails[user.id]) {
      await loadUserDetails(user.id);
    }

    setEditingUser(user.id);
    // Calculate initial locked_lessons based on current system logic
    const currentLockedLessons = userDetails[user.id]?.locked_lessons || {};
    const initialLockedLessons = {};
    const firstActiveLessonIndex = journeyLessons.findIndex((lesson) => lesson.active !== false);
    const unlockedByDefaultIndex = firstActiveLessonIndex >= 0 ? firstActiveLessonIndex : 0;

    journeyLessons.forEach((lesson, index) => {
      // If explicitly set, use that value; otherwise use system default
      initialLockedLessons[lesson.id] = currentLockedLessons[lesson.id] !== undefined
        ? currentLockedLessons[lesson.id]
        : (lesson.active === false ? true : index !== unlockedByDefaultIndex); // First active lesson unlocked by default
    });

    setEditForm({
      username: user.username,
      email: user.email || '',
      grade_level: user.grade_level || {},
      interests: userDetails[user.id]?.interests || user.courses || [], // fallback to user.courses if details not loaded
      courses: userDetails[user.id]?.courses || user.courses || [], // fallback to user.courses
      score: user.score || 0,
      locked_lessons: initialLockedLessons
    });
  };

  // Cancel editing
  const cancelEditing = () => {
    setEditingUser(null);
    setEditForm({});
    setAdminPassword('');
    setEditConfirm(null);
    setResetConfirm(null);
  };

  // Handle edit form changes
  const handleEditChange = (field, value) => {
    setEditForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Submit edit with admin password confirmation
  const handleEditSubmit = async () => {
    if (!adminPassword.trim()) {
      alert('Admin password is required');
      return;
    }

    setEditLoading(true);

    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/users/${editingUser}/edit`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...editForm,
          admin_password: adminPassword
        })
      });

      if (response.ok) {
        // Refresh the page to show updated data (simplest solution)
        window.location.reload();
      } else {
        const error = await response.json();
        alert(error.detail || 'Error updating user');
      }
    } catch (error) {
      console.error('Error updating user:', error);
      alert('Error updating user');
    } finally {
      setEditLoading(false);
    }
  };

  // Handle delete user with admin password
  const handleDeleteUser = async (userId) => {
    if (!adminPassword.trim()) {
      alert('Admin password is required');
      return;
    }

    setEditLoading(true);

    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/delete`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          admin_password: adminPassword
        })
      });

      if (response.ok) {
        setDeleteConfirm(null);
        setAdminPassword('');
        // Refresh to show updated user list
        window.location.reload();
      } else {
        const error = await response.json();
        alert(error.detail || 'Error deleting user');
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      alert('Error deleting user');
    } finally {
      setEditLoading(false);
    }
  };

  // Handle lesson reset
  const handleResetLesson = (courseSlug) => {
    setResetConfirm(courseSlug);
  };

  // Confirm lesson reset with admin password
  const handleConfirmResetLesson = async () => {
    if (!adminPassword.trim()) {
      alert('Admin password is required');
      return;
    }

    setEditLoading(true);

    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/users/${editingUser}/reset-lesson/${resetConfirm}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          admin_password: adminPassword
        })
      });

      if (response.ok) {
        const data = await response.json();
        alert(`Lesson reset successfully! ${data.deleted_answers} answers deleted.`);
        setResetConfirm(null);
        setAdminPassword('');
        // Refresh to show updated data
        window.location.reload();
      } else {
        const error = await response.json();
        alert(error.detail || 'Error resetting lesson');
      }
    } catch (error) {
      console.error('Error resetting lesson:', error);
      alert('Error resetting lesson');
    } finally {
      setEditLoading(false);
    }
  };

  return (
    <div className="users-container">
      <div className="users-header">
        <h2 className="users-title">
          👥 User Management
        </h2>
        <p className="users-subtitle">
          Manage system users ({users.length} total)
        </p>
      </div>

      <div className="users-list">
        <div className="users-list-header">
          <h3 className="list-header-title">Registered Users</h3>
        </div>

        <div className="users-list-content">
          {users.length === 0 ? (
            <div className="empty-state">
              Loading users...
            </div>
          ) : (
            users.map((user, index) => (
              <div key={user.id}>
                <div
                  className="user-item"
                  onClick={() => toggleUserExpansion(user.id)}
                >
                  <div className="user-content">
                    <div className="user-info">
                      <div className="user-main">
                        <UserAvatarCircle
                          username={user.username}
                          size={30}
                          className="admin-user-avatar"
                        />
                        <h4 className="user-name">
                          <span>{user.username}</span>
                          <span className="user-email-inline">
                            ({user.email || 'No email'})
                          </span>
                          {user.is_teacher ? <span className="users-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
                        </h4>
                      </div>

                      <div className="user-details">
                        <span className="user-stat">
                          🏆 Score: {user.score || 0}
                        </span>
                        <span className="user-stat">
                          📅 Joined: {new Date(user.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="expand-container">
                      <span className={`expand-icon ${expandedUsers.has(user.id) ? 'expanded' : ''}`}></span>
                    </div>
                  </div>

                  <div className="user-actions">
                    <button
                      className={`edit-user-btn ${editingUser === user.id ? 'active' : ''}`}
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (editingUser === user.id) {
                          cancelEditing();
                        } else {
                          await startEditing(user);
                          // Auto-expand if not already expanded
                          if (!expandedUsers.has(user.id)) {
                            toggleUserExpansion(user.id);
                          }
                        }
                      }}
                      title={editingUser === user.id ? "Cancel Edit" : "Edit User"}
                    >
                      ✏️
                    </button>
                    <button
                      className="delete-user-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirm(user.id);
                      }}
                      title="Delete User"
                    >
                      🗑️
                    </button>
                    <div
                      className={`teacher-role ${user.is_teacher ? 'enabled' : 'disabled'} clickable`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setTeacherConfirm(user.id);
                      }}
                      title={user.is_teacher ? "Click to remove teacher access" : "Click to approve as teacher"}
                    >
                      {user.is_teacher ? 'Teacher' : 'Student'}
                    </div>
                    <div
                      className={`user-status ${user.is_active ? 'active' : 'deactive'} ${'clickable'}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeactivateConfirm(user.id);
                      }}
                      title={user.is_active ? "Click to deactivate user" : "Click to activate user"}
                    >
                      {user.is_active ? 'Active' : 'Deactive'}
                    </div>
                  </div>
                </div>

                {expandedUsers.has(user.id) && (
                  <div className="user-details-expanded">
                    {loadingDetails.has(user.id) ? (
                      <div className="loading-details">Loading user details...</div>
                    ) : editingUser === user.id ? (
                      /* Edit Form */
                      <div className="user-edit-form">
                        <div className="edit-form-header">
                          <h4>✏️ Edit User Information</h4>
                          <p>All changes require admin password confirmation</p>
                        </div>

                        <div className="edit-form-content">
                          <div className="form-section">
                            <h5>👤 Basic Information</h5>
                            <div className="form-grid">
                              <div className="form-field">
                                <label className="form-label">Username:</label>
                                <input
                                  type="text"
                                  className="form-input"
                                  value={editForm.username || ''}
                                  onChange={(e) => handleEditChange('username', e.target.value)}
                                />
                              </div>
                              <div className="form-field">
                                <label className="form-label">Email:</label>
                                <input
                                  type="email"
                                  className="form-input"
                                  value={editForm.email || ''}
                                  onChange={(e) => handleEditChange('email', e.target.value)}
                                />
                              </div>
                              <div className="form-field">
                                <label className="form-label">Score:</label>
                                <input
                                  type="number"
                                  className="form-input"
                                  value={editForm.score || 0}
                                  onChange={(e) => handleEditChange('score', parseInt(e.target.value) || 0)}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="form-section">
                            <h5>🎯 Interests:</h5>
                            <div className="multiselect-container">
                              <div className="multiselect-list">
                                {ALL_INTERESTS.map((interest) => {
                                  const isSelected = editForm.interests?.includes(interest.value) || false;
                                  return (
                                    <label key={interest.value} className={`multiselect-item ${isSelected ? 'selected' : ''}`}>
                                      <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={(e) => {
                                          const currentInterests = editForm.interests || [];
                                          if (e.target.checked) {
                                            handleEditChange('interests', [...currentInterests, interest.value]);
                                          } else {
                                            handleEditChange('interests', currentInterests.filter(i => i !== interest.value));
                                          }
                                        }}
                                      />
                                      <span className="item-emoji">{interest.emoji}</span>
                                      <span className="item-label">{interest.label}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <div className="form-section">
                            <h5>📚 Courses:</h5>
                            <div className="multiselect-container">
                              <div className="multiselect-list">
                                {ONBOARDING_COURSES.map((course) => {
                                  const isSelected = editForm.courses?.includes(course.value) || false;
                                  return (
                                    <label key={course.value} className={`multiselect-item ${isSelected ? 'selected' : ''}`}>
                                      <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={(e) => {
                                          const currentCourses = editForm.courses || [];
                                          if (e.target.checked) {
                                            handleEditChange('courses', [...currentCourses, course.value]);
                                          } else {
                                            handleEditChange('courses', currentCourses.filter(c => c !== course.value));
                                          }
                                        }}
                                      />
                                      <span className="item-emoji">{course.emoji}</span>
                                      <span className="item-label">{course.label}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <div className="form-section">
                            <h5>🔓 Journey Lesson Access & Reset:</h5>
                            <p className="form-help">Uncheck lessons to unlock them for the user. Click reset to clear progress.</p>
                            <div className="lessons-access-grid">
                              {journeyLessons.map((lesson) => {
                                const isLocked = editForm.locked_lessons?.[lesson.id] === true;
                                return (
                                  <div key={lesson.id} className="lesson-access-item-with-reset">
                                    <label className="lesson-access-item">
                                      <input
                                        type="checkbox"
                                        checked={!isLocked}
                                        disabled={lesson.active === false}
                                        onChange={(e) => {
                                          const newLockedLessons = { ...editForm.locked_lessons };
                                          if (e.target.checked) {
                                            newLockedLessons[lesson.id] = false; // Explicitly set to false for unlocked
                                          } else {
                                            newLockedLessons[lesson.id] = true; // Set to true for locked
                                          }
                                          handleEditChange('locked_lessons', newLockedLessons);
                                        }}
                                      />
                                      <span className="lesson-name">{lesson.title}</span>
                                      {lesson.active === false ? (
                                        <span className="lesson-topic">(Inactive)</span>
                                      ) : lesson.topic ? (
                                        <span className="lesson-topic">({lesson.topic})</span>
                                      ) : null}
                                    </label>
                                    <button
                                      type="button"
                                      className="lesson-reset-btn"
                                      onClick={() => handleResetLesson(lesson.id)}
                                      title={`Reset progress for ${lesson.title}`}
                                      disabled={editLoading || lesson.active === false}
                                    >
                                      🔄 Reset
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          <div className="form-actions">
                            <button
                              className="btn-cancel"
                              onClick={cancelEditing}
                              disabled={editLoading}
                            >
                              Cancel
                            </button>
                            <button
                              className="btn-save"
                              onClick={() => setEditConfirm(user.id)}
                              disabled={editLoading}
                            >
                              Save Changes
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : userDetails[user.id] ? (
                      <div className="user-details-content">
                        <div className="details-section">
                          <h5>👤 Basic Information</h5>
                          <div className="details-grid">
                            <div className="detail-item">
                              <span className="detail-label">Username:</span>
                              <span className="detail-value detail-value-username">
                                <span>{userDetails[user.id].username}</span>
                                {userDetails[user.id].is_teacher ? <span className="users-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
                              </span>
                            </div>
                            <div className="detail-item">
                              <span className="detail-label">Teacher Access:</span>
                              <span className="detail-value">{userDetails[user.id].is_teacher ? 'Approved' : 'Not approved'}</span>
                            </div>
                            <div className="detail-item">
                              <span className="detail-label">Email:</span>
                              <span className="detail-value">{userDetails[user.id].email || 'Not set'}</span>
                            </div>
                            <div className="detail-item">
                              <span className="detail-label">Grade Level:</span>
                              <span className="detail-value">
                                {userDetails[user.id].grade_level ? (
                                  (() => {
                                    const grade = userDetails[user.id].grade_level;
                                    if (typeof grade === 'object' && grade !== null) {
                                      const parts = [];
                                      if (grade.label) parts.push(grade.label);
                                      if (grade.level) parts.push(`(${grade.level})`);
                                      if (grade.year) parts.push(`Year ${grade.year}`);
                                      return parts.length > 0 ? parts.join(' ') : JSON.stringify(grade);
                                    }
                                    return JSON.stringify(grade);
                                  })()
                                ) : 'Not set'}
                              </span>
                            </div>
                            <div className="detail-item">
                              <span className="detail-label">Total Score:</span>
                              <span className="detail-value">{userDetails[user.id].score || 0}</span>
                            </div>
                            <div className="detail-item">
                              <span className="detail-label">Current Streak:</span>
                              <span className="detail-value">{userDetails[user.id].current_streak || 0}</span>
                            </div>
                          </div>
                        </div>

                        <div className="details-section">
                          <h5>🎯 Interests</h5>
                          <div className="interests-list">
                            {userDetails[user.id].interests && Array.isArray(userDetails[user.id].interests) && userDetails[user.id].interests.length > 0 ? (
                              userDetails[user.id].interests.map((interestValue, idx) => {
                                const interest = ALL_INTERESTS.find(i => i.value === interestValue);
                                return (
                                  <span key={idx} className="interest-tag">
                                    {interest ? `${interest.emoji} ${interest.label}` : interestValue}
                                  </span>
                                );
                              })
                            ) : (
                              <span className="detail-value" style={{ color: 'rgba(255,255,255,0.5)', fontStyle: 'italic' }}>
                                Not set
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="details-section">
                          <h5>📚 Courses</h5>
                          <div className="courses-list">
                            {userDetails[user.id].courses && Array.isArray(userDetails[user.id].courses) && userDetails[user.id].courses.length > 0 ? (
                              userDetails[user.id].courses.map((courseValue, idx) => {
                                const course = ONBOARDING_COURSES.find(c => c.value === courseValue);
                                return (
                                  <span key={idx} className="course-tag">
                                    {course ? `${course.emoji} ${course.label}` : courseValue}
                                  </span>
                                );
                              })
                            ) : (
                              <span className="detail-value" style={{ color: 'rgba(255,255,255,0.5)', fontStyle: 'italic' }}>
                                Not set
                              </span>
                            )}
                          </div>
                        </div>

                        {userDetails[user.id] && (
                          <div className="details-section">
                            <h5>📊 Quiz Performance</h5>
                            <div className="quiz-summary">
                              <div className="quiz-section-title">🗺️ Journey Progress:</div>
                              {/* Show all lessons with their status */}
                              {userDetails[user.id].courses_info ? journeyLessons.map((lesson) => {
                                const courseInfo = userDetails[user.id].courses_info?.[lesson.id];
                                const lockedLessons = userDetails[user.id].locked_lessons || {};
                                const quizScores = userDetails[user.id].quiz_scores || {};
                                const lessonIndex = journeyLessons.findIndex(l => l.id === lesson.id);
                                const firstActiveLessonIndex = journeyLessons.findIndex((l) => l.active !== false);
                                const unlockedByDefaultIndex = firstActiveLessonIndex >= 0 ? firstActiveLessonIndex : 0;
                                const explicitLockStatus = lockedLessons[lesson.id];
                                const isLocked = lesson.active === false
                                  ? true
                                  : (explicitLockStatus !== undefined ? explicitLockStatus : (lessonIndex !== unlockedByDefaultIndex));
                                const score = quizScores[lesson.id];

                                let statusText = '';
                                let statusColor = 'rgba(255,255,255,0.7)';
                                let stateClass = 'is-open';
                                let stateIndicatorClass = 'open';

                                if (lesson.active === false) {
                                  statusText = 'Inactive';
                                  statusColor = 'rgba(148, 163, 184, 0.85)';
                                  stateClass = 'is-inactive';
                                  stateIndicatorClass = 'inactive';
                                } else if (isLocked) {
                                  statusText = 'Locked';
                                  statusColor = 'rgba(239, 68, 68, 0.8)';
                                  stateClass = 'is-locked';
                                  stateIndicatorClass = 'locked';
                                } else if (score !== undefined && score !== null) {
                                  let percentage = 0;
                                  const totalQuestions = courseInfo?.total_questions || score?.total || 0;

                                  if (typeof score === 'number') {
                                    percentage = score;
                                    statusText = `${score}%`;
                                  } else if (typeof score === 'object' && score !== null) {
                                    if (Object.prototype.hasOwnProperty.call(score, 'score') && Object.prototype.hasOwnProperty.call(score, 'total')) {
                                      const { score: correctCount, total, percentage: scorePercentage } = score;
                                      percentage = scorePercentage;
                                      statusText = `${correctCount}/${total} correct (${Math.round(percentage)}%)`;
                                    } else {
                                      const correctAnswers = Object.values(score).filter(v => v === true).length;
                                      percentage = totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0;
                                      statusText = `${correctAnswers}/${totalQuestions} correct (${Math.round(percentage)}%)`;
                                    }
                                  } else {
                                    statusText = `${score}`;
                                  }

                                  statusColor = percentage < 70 ? 'rgba(245, 158, 11, 0.8)' : 'rgba(16, 185, 129, 0.8)';
                                } else {
                                  statusText = 'Not started (0%)';
                                  statusColor = 'rgba(245, 158, 11, 0.8)';
                                }

                                return (
                                  <div key={`lesson-${lesson.id}`} className={`quiz-course-item ${stateClass}`}>
                                    <span className="course-name-wrap">
                                      <span className={`course-state-indicator ${stateIndicatorClass}`} />
                                      <span className="course-name">{lesson.title}:</span>
                                    </span>
                                    <span className="quiz-stats" style={{ color: statusColor }}>
                                      {statusText}
                                    </span>
                                  </div>
                                );
                              }).filter(Boolean) : (
                                <div className="quiz-course-item" style={{ color: 'rgba(255,255,255,0.5)' }}>
                                  Loading course information...
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="details-section">
                          <h5>⚙️ Settings & Preferences</h5>
                          <div className="details-grid">
                            {userDetails[user.id].preferences && (
                              <>
                                <div className="detail-item">
                                  <span className="detail-label">LLM Type:</span>
                                  <span className="detail-value">{userDetails[user.id].preferences.llm_type || 'Default'}</span>
                                </div>
                                <div className="detail-item">
                                  <span className="detail-label">Answering Mode:</span>
                                  <span className="detail-value">{userDetails[user.id].preferences.answering_mode || 'Default'}</span>
                                </div>
                              </>
                            )}
                            {userDetails[user.id].ui_settings && (
                              <>
                                <div className="detail-item">
                                  <span className="detail-label">Theme:</span>
                                  <span className="detail-value">{userDetails[user.id].ui_settings.theme_mode || 'Default'}</span>
                                </div>
                                <div className="detail-item">
                                  <span className="detail-label">Chat Messages:</span>
                                  <span className="detail-value">{userDetails[user.id].chat_message_count || 0}</span>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="details-section">
                          <h5>📅 Activity</h5>
                          <div className="details-grid">
                            <div className="detail-item">
                              <span className="detail-label">Last Login:</span>
                              <span className="detail-value">
                                {userDetails[user.id].last_login_date ?
                                  new Date(userDetails[user.id].last_login_date).toLocaleString() :
                                  'Never'}
                              </span>
                            </div>
                            <div className="detail-item">
                              <span className="detail-label">Created:</span>
                              <span className="detail-value">
                                {new Date(userDetails[user.id].created_at).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="error-details">Failed to load user details</div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {deleteConfirm && (
        <div className="delete-confirm-overlay">
          <div className="delete-confirm-dialog">
            <div className="delete-confirm-header">
              <div className="confirm-icon">⚠️</div>
              <h3>Delete User</h3>
              <p>Enter admin password to permanently delete this user</p>
            </div>

            <div className="delete-confirm-body">
              <div className="delete-user-info">
                <p>
                  <strong>User:</strong>{' '}
                  <span className="users-inline-name">
                    {users.find(u => u.id === deleteConfirm)?.username}
                    {users.find(u => u.id === deleteConfirm)?.is_teacher ? <span className="users-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
                  </span>
                </p>
                <p><strong>Action:</strong> This will permanently remove the user and all their data.</p>
                <p className="delete-warning">
                  This action cannot be undone and will permanently remove:
                </p>
                <ul className="delete-list">
                  <li>Quiz answers and scores</li>
                  <li>Chat history</li>
                  <li>Notifications</li>
                  <li>User preferences and settings</li>
                </ul>
              </div>

              <div className="password-input-group">
                <label className="password-label">Admin Password</label>
                <input
                  type="password"
                  className="password-input"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter your admin password"
                  autoFocus
                />
              </div>
            </div>

            <div className="delete-confirm-actions">
              <button
                className="cancel-delete-btn"
                onClick={() => {
                  setDeleteConfirm(null);
                  setAdminPassword('');
                }}
                disabled={editLoading}
              >
                Cancel
              </button>
              <button
                className="confirm-delete-btn"
                onClick={() => handleDeleteUser(deleteConfirm)}
                disabled={editLoading || !adminPassword.trim()}
              >
                {editLoading ? (
                  <>
                    <span className="loading-spinner">⟳</span>
                    Deleting...
                  </>
                ) : (
                  'Confirm Delete'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deactivate Confirmation Dialog */}
      {deactivateConfirm && (
        <div className="delete-confirm-overlay">
          <div className="delete-confirm-dialog">
            <h3>⚠️ {users.find(u => u.id === deactivateConfirm)?.is_active ? 'Deactivate' : 'Activate'} User</h3>
            <p>Are you sure you want to {users.find(u => u.id === deactivateConfirm)?.is_active ? 'deactivate' : 'activate'} this user?</p>
            <p className="delete-warning">
              {users.find(u => u.id === deactivateConfirm)?.is_active
                ? 'The user will not be able to log in until reactivated. All their data will remain intact.'
                : 'The user will be able to log in again. All their previous data will be preserved.'
              }
            </p>
            <div className="delete-confirm-actions">
              <button
                className="cancel-delete-btn"
                onClick={() => setDeactivateConfirm(null)}
              >
                Cancel
              </button>
              <button
                className="confirm-delete-btn"
                onClick={() => handleToggleUserStatus(deactivateConfirm)}
              >
                Yes, {users.find(u => u.id === deactivateConfirm)?.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Teacher Access Confirmation Dialog */}
      {teacherConfirm && (
        <div className="delete-confirm-overlay">
          <div className="delete-confirm-dialog">
            <h3>⚠️ {users.find(u => u.id === teacherConfirm)?.is_teacher ? 'Remove Teacher Access' : 'Approve as Teacher'}</h3>
            <p>
              Are you sure you want to {users.find(u => u.id === teacherConfirm)?.is_teacher ? 'remove teacher access for' : 'approve as teacher'} this user?
            </p>
            <p className="delete-warning">
              {users.find(u => u.id === teacherConfirm)?.is_teacher
                ? 'The user will no longer access the Teacher Courses page or teacher-only course management APIs.'
                : 'The user will be able to access the Teacher Courses page and create/manage teacher courses.'
              }
            </p>
            <div className="delete-confirm-actions">
              <button
                className="cancel-delete-btn"
                onClick={() => setTeacherConfirm(null)}
              >
                Cancel
              </button>
              <button
                className="confirm-delete-btn"
                onClick={() => handleToggleTeacherStatus(teacherConfirm)}
              >
                Yes, {users.find(u => u.id === teacherConfirm)?.is_teacher ? 'Remove Access' : 'Approve'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Lesson Confirmation Dialog */}
      {resetConfirm && (
        <div className="edit-confirm-overlay">
          <div className="edit-confirm-dialog">
            <div className="edit-confirm-header">
              <div className="confirm-icon">🔄</div>
              <h3>Reset Lesson Progress</h3>
              <p>Enter admin password to reset lesson progress</p>
            </div>

            <div className="edit-confirm-body">
              <div className="reset-lesson-info">
                <p><strong>Lesson:</strong> {journeyLessons.find(l => l.id === resetConfirm)?.title}</p>
                <p><strong>Action:</strong> This will delete all quiz answers and reset progress for this lesson.</p>
                <p className="warning-text">⚠️ This action cannot be undone!</p>
              </div>

              <div className="password-input-group">
                <label className="password-label">Admin Password</label>
                <input
                  type="password"
                  className="password-input"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter your admin password"
                  autoFocus
                />
              </div>
            </div>

            <div className="edit-confirm-actions">
              <button
                className="cancel-edit-btn"
                onClick={() => {
                  setResetConfirm(null);
                  setAdminPassword('');
                }}
                disabled={editLoading}
              >
                Cancel
              </button>
              <button
                className="confirm-edit-btn"
                onClick={handleConfirmResetLesson}
                disabled={editLoading || !adminPassword.trim()}
              >
                {editLoading ? (
                  <>
                    <span className="loading-spinner">⟳</span>
                    Resetting...
                  </>
                ) : (
                  'Confirm Reset'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Confirmation Dialog */}
      {editConfirm && (
        <div className="edit-confirm-overlay">
          <div className="edit-confirm-dialog">
            <div className="edit-confirm-header">
              <div className="confirm-icon">🔐</div>
              <h3>Confirm Changes</h3>
              <p>Enter admin password to save user modifications</p>
            </div>

            <div className="edit-confirm-body">
              <div className="password-input-group">
                <label className="password-label">Admin Password</label>
                <input
                  type="password"
                  className="password-input"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter your admin password"
                  autoFocus
                />
              </div>
            </div>

            <div className="edit-confirm-actions">
              <button
                className="cancel-edit-btn"
                onClick={() => {
                  setEditConfirm(null);
                  setAdminPassword('');
                }}
                disabled={editLoading}
              >
                Cancel
              </button>
              <button
                className="confirm-edit-btn"
                onClick={handleEditSubmit}
                disabled={editLoading || !adminPassword.trim()}
              >
                {editLoading ? (
                  <>
                    <span className="loading-spinner">⟳</span>
                    Saving Changes...
                  </>
                ) : (
                  'Confirm & Save'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Users;
