// frontend/src/components/layout/AdminPanel/Forums.jsx

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../../../constants/api.constants';
import './style/Forums.css';

const Forums = () => {
  const navigate = useNavigate();
  
  // Clean state management
  const [forums, setForums] = useState({
    pending: [],
    approved: [],
    rejected: []
  });

  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    closed: 0,
    rejected: 0
  });

  const [activeTab, setActiveTab] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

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

      // Load all data in parallel for better performance
      const [pendingRes, approvedRes, rejectedRes, statsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/forums/pending`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE_URL}/api/admin/forums/approved`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE_URL}/api/admin/forums/rejected`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE_URL}/api/admin/forums/stats`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      // Process responses
      const pendingData = pendingRes.ok ? await pendingRes.json() : [];
      const approvedData = approvedRes.ok ? await approvedRes.json() : [];
      const rejectedData = rejectedRes.ok ? await rejectedRes.json() : [];
      const statsData = statsRes.ok ? await statsRes.json() : {
        total_forums: 0,
        pending_forums: 0,
        approved_forums: 0,
        closed_forums: 0,
        rejected_forums: 0
      };

      setForums({
        pending: pendingData,
        approved: approvedData,
        rejected: rejectedData
      });

      setStats({
        total: statsData.total_forums || 0,
        pending: statsData.pending_forums || 0,
        approved: statsData.approved_forums || 0,
        closed: statsData.closed_forums || 0,
        rejected: statsData.rejected_forums || 0
      });

    } catch (error) {
      console.error('Failed to load forum data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Clean tab change handler
  const handleTabChange = (tabName) => {
    setActiveTab(tabName);
  };

  // Action handlers
  const handleApprove = async (forumId) => {
    setActionLoading(forumId);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/forums/${forumId}/approve`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        // Move forum from pending to approved
        setForums(prev => ({
          ...prev,
          pending: prev.pending.filter(f => f.id !== forumId),
          approved: [...prev.approved, prev.pending.find(f => f.id === forumId)]
        }));
      }
    } catch (error) {
      console.error('Failed to approve forum:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (forumId) => {
    setActionLoading(forumId);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/forums/${forumId}/reject`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        // Move forum from pending to rejected
        setForums(prev => ({
          ...prev,
          pending: prev.pending.filter(f => f.id !== forumId),
          rejected: [...prev.rejected, prev.pending.find(f => f.id === forumId)]
        }));
      }
    } catch (error) {
      console.error('Failed to reject forum:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleRestoreToPending = async (forumId) => {
    setActionLoading(forumId);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/forums/${forumId}/restore`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        // Move forum from rejected to pending
        setForums(prev => {
          const forumToRestore = prev.rejected.find(f => f.id === forumId);
          if (forumToRestore) {
            const restoredForum = { ...forumToRestore, status: 'pending' };
            return {
              ...prev,
              rejected: prev.rejected.filter(f => f.id !== forumId),
              pending: [...prev.pending, restoredForum]
            };
          }
          return prev;
        });
      }
    } catch (error) {
      console.error('Failed to restore forum:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReply = (forumId) => {
    // Navigate to admin forum discussion page
    navigate(`/admin/forum/${forumId}`);
  };

  const handleViewAllForums = () => {
    // Navigate to admin forums list view
    navigate('/admin/forums');
  };

  const handleDelete = async (forumId) => {
    if (!confirm('Are you sure you want to delete this forum?')) return;

    setActionLoading(forumId);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/forums/${forumId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        // Remove forum from all lists
        setForums(prev => ({
          pending: prev.pending.filter(f => f.id !== forumId),
          approved: prev.approved.filter(f => f.id !== forumId),
          rejected: prev.rejected.filter(f => f.id !== forumId)
        }));
        // Reload data to update stats
        await loadAllData();
      }
    } catch (error) {
      console.error('Failed to delete forum:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleCloseForum = async (forumId) => {
    setActionLoading(forumId);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/forums/${forumId}/close`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        // Reload data to update stats and forum list
        await loadAllData();
      }
    } catch (error) {
      console.error('Failed to close forum:', error);
      alert(error.message || 'Failed to close forum');
    } finally {
      setActionLoading(null);
    }
  };

  const handleOpenForum = async (forumId) => {
    setActionLoading(forumId);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${API_BASE_URL}/api/admin/forums/${forumId}/open`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        // Reload data to update stats and forum list
        await loadAllData();
      }
    } catch (error) {
      console.error('Failed to open forum:', error);
      alert(error.message || 'Failed to open forum');
    } finally {
      setActionLoading(null);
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
      <div className="forums-container">
        <div className="forums-loading">
          <div className="loading-spinner"></div>
          <p>Loading forums...</p>
        </div>
      </div>
    );
  }

  // Main render
  return (
    <div className="forums-container">
      {/* Header */}
      <div className="forums-header">
        <h2 className="forums-title">Forum Management</h2>
        <div className="forums-stats">
          <div className="stat-item">
            <span className="stat-label">Total</span>
            <span className="stat-value">{stats.total}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Pending</span>
            <span className="stat-value stat-pending">{stats.pending}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Approved</span>
            <span className="stat-value stat-approved">{stats.approved}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Closed</span>
            <span className="stat-value stat-closed">{stats.closed}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Rejected</span>
            <span className="stat-value stat-rejected">{stats.rejected}</span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="forums-content">
        {/* Tabs */}
        <div className="forums-tabs">
          <div
            className={`tab-item ${activeTab === 'pending' ? 'active' : ''}`}
            onClick={() => handleTabChange('pending')}
          >
            Pending ({forums.pending.length})
          </div>
          <div
            className={`tab-item ${activeTab === 'approved' ? 'active' : ''}`}
            onClick={() => handleTabChange('approved')}
          >
            Approved ({forums.approved.length})
          </div>
          <div
            className={`tab-item ${activeTab === 'rejected' ? 'active' : ''}`}
            onClick={() => handleTabChange('rejected')}
          >
            Rejected ({forums.rejected.length})
          </div>
        </div>

        {/* Tab Content */}
        <div className="forums-list">
          {/* Search Bar */}
          <div className="admin-forums-search-container">
            <input
              type="text"
              placeholder="Search forums by title, content, or author..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="admin-forums-search-input"
            />
          </div>

          <div className="forums-list-content">
          {activeTab === 'pending' && (
            <div className="tab-content">
              {forums.pending.length === 0 ? (
                <div className="empty-state">
                  <span>No pending forums to review</span>
                </div>
              ) : (
                forums.pending
                  .filter(f => 
                    f.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    f.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    f.author.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map(forum => (
                  <ForumItem
                    key={forum.id}
                    forum={forum}
                    actions={['approve', 'reject', 'delete']}
                    onApprove={handleApprove}
                    onReject={handleReject}
                    onDelete={handleDelete}
                    actionLoading={actionLoading}
                  />
                ))
              )}
            </div>
          )}

          {activeTab === 'approved' && (
            <div className="tab-content">
              {forums.approved.length === 0 ? (
                <div className="empty-state">
                  <span>No approved forums</span>
                </div>
              ) : (
                forums.approved
                  .filter(f => 
                    f.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    f.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    f.author.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map(forum => (
                    <ForumItem
                      key={forum.id}
                      forum={forum}
                      actions={forum.status === 'closed' 
                        ? ['open', 'delete'] 
                        : ['close', 'reply', 'delete']}
                      onClose={handleCloseForum}
                      onOpen={handleOpenForum}
                      onReply={handleReply}
                      onDelete={handleDelete}
                      actionLoading={actionLoading}
                    />
                  ))
              )}
            </div>
          )}

          {activeTab === 'rejected' && (
            <div className="tab-content">
              {forums.rejected.length === 0 ? (
                <div className="empty-state">
                  <span>No rejected forums</span>
                </div>
              ) : (
                forums.rejected
                  .filter(f => 
                    f.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    f.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    f.author.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map(forum => (
                    <ForumItem
                      key={forum.id}
                      forum={forum}
                      actions={['restore', 'delete']}
                      onRestore={handleRestoreToPending}
                      onDelete={handleDelete}
                      actionLoading={actionLoading}
                    />
                  ))
              )}
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Forum Item Component
const ForumItem = ({
  forum,
  actions = [],
  onApprove,
  onReject,
  onRestore,
  onReply,
  onClose,
  onOpen,
  onDelete,
  actionLoading
}) => (
  <div className="forum-item">
    <div className="forum-header">
      <div className="forum-title-section">
        <h4 className="forum-title">{forum.title}</h4>
        <div className="forum-meta">
          <span className="forum-author">By: {forum.author}</span>
          <span className="forum-date">Created: {new Date(forum.created_at).toLocaleDateString()}</span>
        </div>
      </div>
      {forum.status && (
        <div className={`forum-status status-${forum.status}`}>
          {forum.status.charAt(0).toUpperCase() + forum.status.slice(1)}
        </div>
      )}
    </div>

    <div className="forum-content">
      <p>{forum.content}</p>
    </div>

    {actions.length > 0 && (
      <div className="forum-actions-container">
        {actions.includes('approve') && (
          <button
            className="action-btn approve-btn"
            onClick={() => onApprove(forum.id)}
            disabled={actionLoading === forum.id}
          >
            <span>
              {actionLoading === forum.id ? '⏳' : '✅'} {actionLoading === forum.id ? 'Approving...' : 'Approve'}
            </span>
          </button>
        )}
        {actions.includes('reject') && (
          <button
            className="action-btn reject-btn"
            onClick={() => onReject(forum.id)}
            disabled={actionLoading === forum.id}
          >
            <span>
              {actionLoading === forum.id ? '⏳' : '❌'} {actionLoading === forum.id ? 'Rejecting...' : 'Reject'}
            </span>
          </button>
        )}
        {actions.includes('restore') && (
          <button
            className="action-btn restore-btn"
            onClick={() => onRestore(forum.id)}
            disabled={actionLoading === forum.id}
          >
            <span>
              {actionLoading === forum.id ? '⏳' : '↩️'} {actionLoading === forum.id ? 'Restoring...' : 'Restore'}
            </span>
          </button>
        )}
        {actions.includes('close') && (
          <button
            className="action-btn close-btn"
            onClick={() => onClose(forum.id)}
            disabled={actionLoading === forum.id}
          >
            <span>
              {actionLoading === forum.id ? '⏳' : '🔒'} {actionLoading === forum.id ? 'Closing...' : 'Close'}
            </span>
          </button>
        )}
        {actions.includes('open') && (
          <button
            className="action-btn open-btn"
            onClick={() => onOpen(forum.id)}
            disabled={actionLoading === forum.id}
          >
            <span>
              {actionLoading === forum.id ? '⏳' : '🔓'} {actionLoading === forum.id ? 'Opening...' : 'Open'}
            </span>
          </button>
        )}
        {actions.includes('reply') && (
          <button
            className="action-btn reply-btn"
            onClick={() => onReply(forum.id)}
          >
            <span>💬 Reply</span>
          </button>
        )}
        {actions.includes('delete') && (
          <button
            className="action-btn delete-btn"
            onClick={() => onDelete(forum.id)}
            disabled={actionLoading === forum.id}
          >
            <span>
              {actionLoading === forum.id ? '⏳' : '🗑️'} {actionLoading === forum.id ? 'Deleting...' : 'Delete'}
            </span>
          </button>
        )}
      </div>
    )}
  </div>
);

export default Forums;