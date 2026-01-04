// frontend/src/components/layout/Notifications/ForumDiscussion.jsx

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import fetchInstance from '../../../api/fetchInstance';
import './style/ForumDiscussion.css';

const ForumDiscussion = ({ username }) => {
  const { forumId } = useParams();
  const navigate = useNavigate();
  const [forum, setForum] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchForumData();
  }, [forumId]);

  const fetchForumData = async () => {
    try {
      setLoading(true);

      // Fetch forum details
      const forumResponse = await fetchInstance(`/api/forums/${forumId}`);
      setForum(forumResponse);

    } catch (error) {
      console.error('Failed to fetch forum data:', error);
      if (error.message?.includes('403') || error.message?.includes('404')) {
        // Redirect if forum not found or not accessible
        navigate('/');
      }
    } finally {
      setLoading(false);
    }
  };


  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  if (loading) {
    return (
      <div className="forum-discussion-loading">
        <div className="loading-spinner"></div>
        <p>Loading discussion...</p>
      </div>
    );
  }

  if (!forum) {
    return (
      <div className="forum-discussion-error">
        <h2>Forum Not Found</h2>
        <p>This forum may not exist or you don't have permission to view it.</p>
        <button onClick={() => navigate('/')} className="back-button">
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="forum-discussion-container">
      <button
        className="forum-back-button"
        onClick={() => navigate('/')}
        title="Back to Home"
      >
        ← Back
      </button>

      {/* Forum Title */}
      <div className="forum-title-section">
        <h1 className="forum-title">{forum.title}</h1>
      </div>

      {/* Coming Soon Content */}
      <div className="forum-coming-soon">
        <div className="coming-soon-content">
          <div className="coming-soon-icon">
            <span>💬</span>
          </div>
          <h2 className="coming-soon-title">Coming Soon</h2>
          <p className="coming-soon-description">
            This discussion feature is currently under development. You can view the topic and question below, but the discussion functionality will be available soon.
          </p>
          <div className="coming-soon-question">
            <h3>Your Question:</h3>
            <div className="question-content">
              {forum.content}
            </div>
          </div>
          <div className="coming-soon-footer">
            <div className="coming-soon-badge">
              <span className="badge-icon">🚀</span>
              <span className="badge-text">Coming Soon</span>
            </div>
            <div className="progress-indicator">
              <div className="progress-bar">
                <div className="progress-fill"></div>
              </div>
              <span className="progress-text">Under Development</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForumDiscussion;
