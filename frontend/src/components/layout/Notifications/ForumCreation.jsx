// frontend/src/components/layout/Notifications/ForumCreation.jsx

import React, { useState } from 'react';
import fetchInstance from '../../../api/fetchInstance';
import './style/ForumCreation.css';

const ForumCreation = ({ isOpen, onClose, onForumCreated }) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title.trim() || !content.trim()) {
      setError('Please fill in both title and content');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetchInstance('/api/forums', 'POST', {
        title: title.trim(),
        content: content.trim()
      });

      setSuccess(true);

      // Reset form
      setTitle('');
      setContent('');

      // Notify parent component
      if (onForumCreated) {
        onForumCreated(response);
      }

      // Close modal after a short delay
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 2000);

    } catch (error) {
      console.error('Failed to create forum:', error);
      setError(error.message || 'Failed to create forum. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setTitle('');
      setContent('');
      setError('');
      setSuccess(false);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="forum-creation-overlay" onClick={handleClose}>
      <div className="forum-creation-modal" onClick={(e) => e.stopPropagation()}>
        <div className="forum-creation-header">
          <h3>Create New Forum Discussion</h3>
          <button
            className="forum-creation-close"
            onClick={handleClose}
            disabled={loading}
          >
            ✕
          </button>
        </div>

        <div className="forum-creation-body">
          {success ? (
            <div className="forum-creation-success">
              <div className="success-icon">✅</div>
              <h4>Forum Created Successfully!</h4>
              <p>Your forum post has been submitted and is pending admin approval.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="forum-form-group">
                <label htmlFor="forum-title">Discussion Title *</label>
                <input
                  id="forum-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter a clear, descriptive title for your discussion..."
                  maxLength={50}
                  disabled={loading}
                  required
                />
                <div className="char-count">{title.length}/50</div>
              </div>

              <div className="forum-form-group">
                <label htmlFor="forum-content">Discussion Content *</label>
                <textarea
                  id="forum-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Describe your question or topic in detail. Provide context and what you're looking for..."
                  rows={8}
                  maxLength={2000}
                  disabled={loading}
                  required
                />
                <div className="char-count">{content.length}/2000</div>
              </div>

              {error && (
                <div className="error-message">
                  <span>❌</span> {error}
                </div>
              )}

              <div className="forum-form-actions">
                <button
                  type="button"
                  className="forum-cancel-button"
                  onClick={handleClose}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="forum-submit-button"
                  disabled={loading || !title.trim() || !content.trim()}
                >
                  {loading ? 'Creating...' : 'Create Discussion'}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="forum-creation-footer">
          <p className="info-text">
            💡 Your forum post will be reviewed by an administrator before being published.
            All approved discussions are visible to all users.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ForumCreation;
