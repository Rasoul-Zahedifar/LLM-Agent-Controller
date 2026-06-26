// frontend/src/components/layout/AdminPanel/Courses.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../../../constants/api.constants';
import UserAvatarCircle from '../../common/UserAvatarCircle';
import './style/Courses.css';

const Courses = () => {
  const navigate = useNavigate();
  const [teachers, setTeachers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    const loadTeachers = async () => {
      setLoading(true);
      setError('');
      try {
        const adminToken = localStorage.getItem('admin_token');
        if (!adminToken) {
          throw new Error('Admin authentication is required.');
        }

        const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error('Unable to load teachers right now.');
        }

        const rows = await response.json();
        if (!mounted) return;

        const teacherRows = (Array.isArray(rows) ? rows : [])
          .filter((user) => Boolean(user?.is_teacher))
          .map((user) => String(user?.username || '').trim())
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

        setTeachers(teacherRows);
      } catch (err) {
        if (!mounted) return;
        setError(err?.message || 'Unable to load teachers right now.');
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadTeachers();
    return () => { mounted = false; };
  }, []);

  const filteredTeachers = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) return teachers;
    return teachers.filter((name) => name.toLowerCase().includes(keyword));
  }, [teachers, searchTerm]);

  const openTeacherCourses = (teacherUsername) => {
    localStorage.setItem('admin_active_section', 'courses');
    navigate(`/admin/courses/${encodeURIComponent(teacherUsername)}`);
  };

  return (
    <div className="admin-courses-container">
      <div className="admin-courses-header">
        <h2 className="admin-courses-title">Courses</h2>
        <p className="admin-courses-subtitle">Select a teacher to open and manage their course workspace.</p>
      </div>

      <div className="admin-courses-panel">
        <div className="admin-courses-search-row">
          <input
            type="text"
            className="admin-courses-search-input"
            placeholder="Search teacher by username..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
          <span className="admin-courses-count">{filteredTeachers.length}</span>
        </div>

        {loading ? (
          <div className="admin-courses-state">Loading teachers...</div>
        ) : error ? (
          <div className="admin-courses-state admin-courses-error">{error}</div>
        ) : filteredTeachers.length === 0 ? (
          <div className="admin-courses-state">No teacher found.</div>
        ) : (
          <div className="admin-courses-list">
            {filteredTeachers.map((teacherName) => (
              <button
                key={teacherName}
                type="button"
                className="admin-courses-teacher-row"
                onClick={() => openTeacherCourses(teacherName)}
                title={`Open ${teacherName} courses`}
              >
                <span className="admin-courses-teacher-main">
                  <UserAvatarCircle
                    username={teacherName}
                    size={34}
                    className="admin-courses-avatar"
                  />
                  <span className="admin-courses-teacher-name">{teacherName}</span>
                </span>
                <span className="admin-courses-open-label">Open</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Courses;
