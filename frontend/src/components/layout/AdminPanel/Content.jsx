// frontend/src/components/layout/AdminPanel/Content.jsx

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../../../constants/api.constants';
import { MarkdownRenderer } from '../../common/MarkdownRenderer';
import './style/Content.css';

const Content = () => {
  const navigate = useNavigate();

  // Clean state management
  const [allContents, setAllContents] = useState([]);
  const [stats, setStats] = useState({
    total: 0
  });

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedContentComments, setSelectedContentComments] = useState([]);
  const [selectedContent, setSelectedContent] = useState(null);
  const [newComment, setNewComment] = useState('');

  // Render content blocks function
  const renderContentBlocks = (contentBlocks) => {
    if (!contentBlocks) return null;

    try {
      const blocks = typeof contentBlocks === 'string' ? JSON.parse(contentBlocks) : contentBlocks;

      if (!Array.isArray(blocks) || blocks.length === 0) {
        return null;
      }

      return (
        <div className="admin-content-blocks-display">
          {blocks.map((block, index) => (
            <div key={index} className="admin-content-display-block">
              {block.type === 'text' && block.content && (
                <div className="admin-content-text-block">
                  <MarkdownRenderer content={block.content} />
                </div>
              )}

              {block.type === 'video' && block.file_id && (
                <div className="admin-content-media-block">
                  <video
                    controls
                    style={{ maxWidth: '100%', maxHeight: '300px', borderRadius: '6px' }}
                    preload="metadata"
                  >
                    <source src={`${API_BASE_URL}/api/files/${block.file_id}`} type={`video/${block.file_name?.split('.').pop() || 'mp4'}`} />
                    Your browser does not support the video tag.
                  </video>
                </div>
              )}

              {block.type === 'image' && block.file_id && (
                <div className="admin-content-media-block">
                  <img
                    src={`${API_BASE_URL}/api/files/${block.file_id}`}
                    alt={block.file_name || 'Content image'}
                    style={{
                      maxWidth: '100%',
                      maxHeight: '300px',
                      objectFit: 'contain',
                      borderRadius: '6px'
                    }}
                    onError={(e) => {
                      console.error('Error loading image:', block.file_id);
                    }}
                  />
                </div>
              )}

              {block.type === 'document' && block.file_id && (
                <div className="admin-content-document-block">
                  <div className="admin-content-document-info">
                    <span className="admin-content-document-icon">📄</span>
                    <span className="admin-content-document-name">{block.file_name || 'Document'}</span>
                  </div>
                  <a
                    href={`${API_BASE_URL}/api/files/${block.file_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="admin-content-download-btn"
                  >
                    Download
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      );
    } catch (err) {
      console.error('Error parsing content blocks:', err);
      return <p>Error displaying content blocks</p>;
    }
  };

  // Load all data on mount
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      const token = localStorage.getItem('admin_token');
      if (!token) {
        setLoading(false);
        return;
      }

      // Load all content data
      const [statsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/contents/stats`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      // Process stats
      const statsData = statsRes.ok ? await statsRes.json() : {
        total_contents: 0
      };

      setStats({
        total: statsData.total_contents || 0
      });

      // Load all contents from different statuses
      const [pendingRes, approvedRes, rejectedRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/contents/pending`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE_URL}/api/admin/contents/approved`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE_URL}/api/admin/contents/rejected`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      const pendingData = pendingRes.ok ? await pendingRes.json() : [];
      const approvedData = approvedRes.ok ? await approvedRes.json() : [];
      const rejectedData = rejectedRes.ok ? await rejectedRes.json() : [];

      // Combine all contents
      const combinedContents = [
        ...pendingData,
        ...approvedData,
        ...rejectedData
      ];

      setAllContents(combinedContents);

    } catch (error) {
      console.error('Failed to load content data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Action handlers

  const handleDelete = async (contentId) => {
    if (!confirm('Are you sure you want to delete this content?')) return;

    setActionLoading(contentId);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/contents/${contentId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        // Remove content from the list
        setAllContents(prev => prev.filter(c => c.id !== contentId));
        // Reload data to update stats
        await loadAllData();
      }
    } catch (error) {
      console.error('Failed to delete content:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleViewContent = (content) => {
    setSelectedContent(content);
    setShowViewModal(true);
  };

  const handleViewComments = async (content) => {
    setSelectedContent(content);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/contents/${content.id}/comments`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        const comments = await response.json();
        setSelectedContentComments(comments);
        setShowCommentsModal(true);
      }
    } catch (error) {
      console.error('Failed to load comments:', error);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) return;

    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/contents/${selectedContent.id}/add-comment`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ comment: newComment })
      });

      if (response.ok) {
        const result = await response.json();
        setSelectedContentComments(prev => [result.comment, ...prev]);
        setNewComment('');
      }
    } catch (error) {
      console.error('Failed to add comment:', error);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!confirm('Are you sure you want to delete this comment?')) return;

    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/contents/comments/${commentId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        setSelectedContentComments(prev => prev.filter(c => c.id !== commentId));
      }
    } catch (error) {
      console.error('Failed to delete comment:', error);
    }
  };

  // Utility functions
  const formatDate = (dateString) => {
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return 'Invalid Date';
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="admin-content-container">
        <div className="admin-content-loading">
          <div className="admin-content-loading-spinner"></div>
          <p>Loading contents...</p>
        </div>
      </div>
    );
  }

  // Main render
  return (
    <div className="admin-content-container">
      {/* Header */}
      <div className="admin-content-header">
        <h2 className="admin-content-title">Content Management</h2>
      </div>

      {/* Content */}
      <div className="admin-content-content">
        {/* Search Bar */}
        <div className="admin-content-search-container">
          <input
            type="text"
            placeholder="Search contents by title, content, type, or author..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="admin-content-search-input"
          />
        </div>

        {/* Content List */}
        <div className="admin-content-list">
          {allContents.length === 0 ? (
            <div className="admin-content-empty-state">
              <span>No contents found</span>
            </div>
          ) : (
            allContents
              .filter(c =>
                c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                c.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
                c.type.toLowerCase().includes(searchTerm.toLowerCase()) ||
                c.author.toLowerCase().includes(searchTerm.toLowerCase())
              )
              .map(content => (
                <ContentItem
                  key={content.id}
                  content={content}
                  onViewContent={handleViewContent}
                  onViewComments={handleViewComments}
                  onDelete={handleDelete}
                  actionLoading={actionLoading}
                />
              ))
          )}
        </div>
      </div>

      {/* View Content Modal */}
      {showViewModal && selectedContent && (
        <div className="admin-content-view-modal-overlay">
          <div className="admin-content-view-modal">
            <div className="admin-content-view-modal-header">
              <h3>{selectedContent.title}</h3>
              <button
                className="admin-content-view-modal-close"
                onClick={() => setShowViewModal(false)}
              >
                ×
              </button>
            </div>

            <div className="admin-content-view-modal-content">
              <div className="admin-content-view-meta">
                <div className="admin-content-view-meta-item">
                  <strong>Author:</strong> {selectedContent.author}
                </div>
                <div className="admin-content-view-meta-item">
                  <strong>Type:</strong> {selectedContent.type}
                </div>
                <div className="admin-content-view-meta-item">
                  <strong>Created:</strong> {formatDate(selectedContent.created_at)}
                </div>
              </div>

              {selectedContent.content_blocks && renderContentBlocks(selectedContent.content_blocks)}
            </div>
          </div>
        </div>
      )}

      {/* Comments Modal */}
      {showCommentsModal && selectedContent && (
        <div className="admin-content-comments-modal-overlay">
          <div className="admin-content-comments-modal">
            <div className="admin-content-comments-modal-header">
              <h3>Comments for: {selectedContent.title}</h3>
              <button
                className="admin-content-comments-modal-close"
                onClick={() => setShowCommentsModal(false)}
              >
                ×
              </button>
            </div>

            <div className="admin-content-comments-modal-content">
              <div className="admin-content-add-comment">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Add a comment as admin..."
                  className="admin-content-comment-input"
                  rows="3"
                />
                <button
                  onClick={handleAddComment}
                  disabled={!newComment.trim()}
                  className="admin-content-add-comment-btn"
                >
                  Add Comment
                </button>
              </div>

              <div className="admin-content-comments-list">
                {selectedContentComments.length === 0 ? (
                  <div className="admin-content-no-comments">
                    No comments yet
                  </div>
                ) : (
                  selectedContentComments.map(comment => (
                    <div key={comment.id} className="admin-content-comment-item">
                      <div className="admin-content-comment-header">
                        <span className="admin-content-comment-author">
                          {comment.user_id === 'admin' ? 'Admin' : comment.user_id}
                        </span>
                        <span className="admin-content-comment-date">
                          {formatDate(comment.created_at)}
                        </span>
                        {comment.user_id === 'admin' && (
                          <button
                            onClick={() => handleDeleteComment(comment.id)}
                            className="admin-content-comment-delete-btn"
                          >
                            🗑️
                          </button>
                        )}
                      </div>
                      <div className="admin-content-comment-text">
                        {comment.comment}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Content Item Component
const ContentItem = ({
  content,
  onViewContent,
  onViewComments,
  onDelete,
  actionLoading
}) => {
  return (
    <div className="admin-content-item">
      <div className="admin-content-item-header">
        <div className="admin-content-item-title-section">
          <h4 className="admin-content-item-title">{content.title}</h4>
          <div className="admin-content-item-meta">
            <span className="admin-content-item-author">By: {content.author}</span>
            <span className="admin-content-item-type">Type: {content.type}</span>
            <span className="admin-content-item-date">Created: {new Date(content.created_at).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      <div className="admin-content-item-content">
        <MarkdownRenderer
          content={content.content.length > 300 ? `${content.content.substring(0, 300)}...` : content.content}
        />
      </div>

      <div className="admin-content-item-actions">
        <button
          className="admin-content-action-btn admin-content-view-btn"
          onClick={() => onViewContent(content)}
        >
          <span>👁️ View</span>
        </button>
        <button
          className="admin-content-action-btn admin-content-comments-btn"
          onClick={() => onViewComments(content)}
        >
          <span>💬 Comments</span>
        </button>
        <button
          className="admin-content-action-btn admin-content-delete-btn"
          onClick={() => onDelete(content.id)}
          disabled={actionLoading === content.id}
        >
          <span>
            {actionLoading === content.id ? '⏳' : '🗑️'} {actionLoading === content.id ? 'Deleting...' : 'Delete'}
          </span>
        </button>
      </div>
    </div>
  );
};

export default Content;
