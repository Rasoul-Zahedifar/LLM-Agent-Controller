// frontend/src/components/layout/Notifications/ForumDiscussion.jsx

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import fetchInstance from '../../../api/fetchInstance';
import { API_BASE_URL } from '../../../constants/api.constants';
import UserAvatarCircle from '../../common/UserAvatarCircle';
import './style/ForumDiscussion.css';

const ForumDiscussion = ({ username: propUsername, isAdminMode = false }) => {
  const { forumId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);
  const [forum, setForum] = useState(null);
  const [messages, setMessages] = useState([]);
  const [allForums, setAllForums] = useState([]);
  const [pendingForums, setPendingForums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [editingMessage, setEditingMessage] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [pinnedForums, setPinnedForums] = useState([]);
  const [username, setUsername] = useState(
    isAdminMode ? 'Admin' : (propUsername || localStorage.getItem('username') || 'Player')
  );
  const [isForumListView, setIsForumListView] = useState(false); // will be set in useEffect
  const [isAdmin, setIsAdmin] = useState(isAdminMode);
  const isMyDiscussionsView = !isAdminMode && searchParams.get('view') === 'mine';


  useEffect(() => {
    setIsForumListView(!forumId);
    setMobileSidebarOpen(false);
    // Set admin status and username first
    if (isAdminMode) {
      setIsAdmin(true);
      setUsername('Admin');
    } else {
      const adminToken = localStorage.getItem('admin_token');
      setIsAdmin(!!adminToken);
      const storedUsername = localStorage.getItem('username');
      if (storedUsername) {
        setUsername(storedUsername);
      }
    }
    fetchForumData();
  }, [forumId, isAdminMode, isMyDiscussionsView]);

  // Add class to body for forum pages to position floating bot on left
  useEffect(() => {
    document.body.classList.add('forum-page');
    return () => {
      document.body.classList.remove('forum-page');
    };
  }, []);


  useEffect(() => {
    // Update username from localStorage (only for regular users, not admin)
    if (!isAdminMode) {
      const storedUsername = localStorage.getItem('username');
      if (storedUsername && storedUsername !== username) {
        setUsername(storedUsername);
      }
    } else {
      // In admin mode, always keep username as "Admin"
      setUsername('Admin');
    }
  }, [username, isAdminMode]);

  useEffect(() => {
    if (messages.length > 0) {
      scrollToBottom();
    }
  }, [messages]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 700) {
        setMobileSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Helper function to make API calls with appropriate token
  const adminFetch = async (url, method = 'GET', body = null) => {
    const adminToken = localStorage.getItem('admin_token');
    if (!adminToken) {
      throw new Error('Admin token not found');
    }

    const response = await fetch(`${API_BASE_URL}${url}`, {
      method: method.toUpperCase(),
      headers: {
        'Authorization': `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || `HTTP ${response.status}`);
    }

    return await response.json();
  };

  const fetchForumData = async () => {
    try {
      setLoading(true);

      // Always fetch all forums for sidebar
      await fetchAllForums();
      // Only fetch pinned forums for regular users
      if (!isAdminMode) {
        await fetchPinnedForums();
      }
      if (!isAdminMode && !forumId && isMyDiscussionsView) {
        await fetchPendingForums();
      } else if (!isAdminMode) {
        setPendingForums([]);
      }

      if (forumId) {
        // Single forum view
        setIsForumListView(false);

      // Fetch forum details
      const forumResponse = isAdminMode 
        ? await adminFetch(`/api/forums/${forumId}`)
        : await fetchInstance(`/api/forums/${forumId}`);
      if (!isAdminMode && forumResponse?.status === 'pending') {
        // Pending discussions are not enterable until admin approval.
        navigate('/forum?view=mine', { replace: true });
        return;
      }
      setForum(forumResponse);

        // Fetch messages for this forum
        const messagesResponse = isAdminMode
          ? await adminFetch(`/api/forums/${forumId}/messages`)
          : await fetchInstance(`/api/forums/${forumId}/messages`);
        setMessages(messagesResponse);
      } else {
        // Forum list view
        setIsForumListView(true);
        setForum(null);
        setMessages([]);
      }

    } catch (error) {
      console.error('Failed to fetch forum data:', error);
      if (error.message?.includes('403') || error.message?.includes('404')) {
        if (isAdminMode) {
          navigate('/admin/forums');
        } else {
          navigate('/');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchAllForums = async () => {
    try {
      const forumsResponse = isAdminMode
        ? await adminFetch('/api/forums')
        : await fetchInstance('/api/forums');
      const forums = Array.isArray(forumsResponse) ? forumsResponse : [];
      // Regular users should never see pending forums in public/community lists.
      setAllForums(isAdminMode ? forums : forums.filter((f) => f.status !== 'pending'));
    } catch (error) {
      console.error('Failed to fetch forums:', error);
    }
  };

  const fetchPinnedForums = async () => {
    try {
      // Admin doesn't need pinned forums, skip for admin mode
      if (isAdminMode) {
        setPinnedForums([]);
        return;
      }
      const pinnedForumsResponse = await fetchInstance('/api/user/pinned-forums');
      const pinned = Array.isArray(pinnedForumsResponse) ? pinnedForumsResponse : [];
      setPinnedForums(pinned.filter((f) => f.status !== 'pending'));
    } catch (error) {
      console.error('Failed to fetch pinned forums:', error);
      setPinnedForums([]);
    }
  };

  const fetchPendingForums = async () => {
    try {
      if (isAdminMode) {
        setPendingForums([]);
        return;
      }
      const response = await fetchInstance('/api/forums/user/pending');
      const pending = Array.isArray(response) ? response : [];
      setPendingForums(pending);
    } catch (error) {
      console.error('Failed to fetch pending forums:', error);
      setPendingForums([]);
    }
  };

  const handlePinForum = async (forum) => {
    try {
      if (isAdminMode) {
        // Admin doesn't need to pin forums
        return;
      }
      await fetchInstance(`/api/forums/${forum.id}/pin`, 'POST');
      await fetchPinnedForums();
    } catch (error) {
      console.error('Failed to pin forum:', error);
    }
  };

  const handleUnpinForum = async (forumId) => {
    try {
      if (isAdminMode) {
        // Admin doesn't need to unpin forums
        return;
      }
      await fetchInstance(`/api/forums/${forumId}/pin`, 'DELETE');
      await fetchPinnedForums();
    } catch (error) {
      console.error('Failed to unpin forum:', error);
    }
  };

  const handleCloseForum = async () => {
    if (!forum || !window.confirm('Are you sure you want to close this forum? No new messages can be posted after closing.')) {
      return;
    }

    try {
      if (isAdminMode) {
        // Use admin endpoint for closing forum
        await adminFetch(`/api/admin/forums/${forumId}/close`, 'PUT');
      } else {
        await fetchInstance(`/api/forums/${forumId}/close`, 'PUT');
      }
      await fetchForumData(); // Refresh forum data to update status
    } catch (error) {
      console.error('Failed to close forum:', error);
      alert(error.message || 'Failed to close forum');
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const messageDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diffTime = today - messageDate;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    let datePrefix = '';
    if (diffDays === 0) {
      datePrefix = 'Today';
    } else if (diffDays === 1) {
      datePrefix = 'Yesterday';
    } else if (diffDays < 7) {
      datePrefix = `${diffDays} days ago`;
    } else {
      datePrefix = date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      });
    }

    const timeString = date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });

    return `${datePrefix} at ${timeString}`;
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || sending) return;

    setSending(true);
    try {
      if (editingMessage) {
        // Edit existing message
        const response = isAdminMode
          ? await adminFetch(
              `/api/forums/messages/${editingMessage.id}`,
              'PUT',
              { content: newMessage.trim() }
            )
          : await fetchInstance(
              `/api/forums/messages/${editingMessage.id}`,
              'PUT',
              {
                content: newMessage.trim(),
              }
            );

        setMessages(prev =>
          prev.map(msg => (msg.id === editingMessage.id ? response : msg))
        );
        setEditingMessage(null);
      } else {
        // Create new message
        const response = isAdminMode
          ? await adminFetch(
              `/api/forums/${forumId}/messages`,
              'POST',
              {
                forum_id: forumId,
                content: newMessage.trim(),
              }
            )
          : await fetchInstance(
              `/api/forums/${forumId}/messages`,
              'POST',
              {
                forum_id: forumId,
                content: newMessage.trim(),
              }
            );

        setMessages(prev => [...prev, response]);
      }
      setNewMessage('');
    } catch (error) {
      console.error('Failed to send message:', error);
      alert(error.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const startEditing = (message) => {
    // Admin can edit any message, regular users can only edit their own
    if (!isAdminMode && message.author !== username) return;
    setEditingMessage(message);
    setNewMessage(message.content);
  };

  const cancelEditing = () => {
    setEditingMessage(null);
    setNewMessage('');
  };

  const navigateFromSidebar = (path) => {
    setMobileSidebarOpen(false);
    navigate(path);
  };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('Are you sure you want to delete this message?')) {
      return;
    }

    try {
      const adminToken = localStorage.getItem('admin_token');
      if (!adminToken) {
        alert('Admin access required');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/admin/forums/messages/${messageId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        // Remove message from state
        setMessages(prev => prev.filter(msg => msg.id !== messageId));
      } else {
        const errorData = await response.json();
        alert(errorData.detail || 'Failed to delete message');
      }
    } catch (error) {
      console.error('Failed to delete message:', error);
      alert('Failed to delete message');
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (loading) {
    return (
      <div className="fd-loading" style={{ padding: '20px', textAlign: 'center' }}>
        <div className="fd-loading-spinner" style={{
          width: '40px',
          height: '40px',
          border: '4px solid #dee2e6',
          borderTop: '4px solid #007bff',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
          margin: '0 auto 20px'
        }}></div>
        <p>Loading discussion...</p>
      </div>
    );
  }

  // Show error if forum not found (only after loading is complete)
  if (forumId && !loading && !forum) {
    return (
      <div className="fd-error">
        <h2>Forum Not Found</h2>
        <p>This forum may not exist or you don't have permission to view it.</p>
        <button onClick={() => navigate(isAdminMode ? '/admin/forums' : '/forum')} className="fd-back-btn">
          Back to Discussions
        </button>
      </div>
    );
  }

  // Render forum list view
  if (isForumListView) {
    const searchValue = searchTerm.toLowerCase();
    const matchesSearch = (forumItem) =>
      forumItem.title.toLowerCase().includes(searchValue) ||
      forumItem.content.toLowerCase().includes(searchValue) ||
      forumItem.author.toLowerCase().includes(searchValue);

    const visibleForums = isMyDiscussionsView
      ? allForums.filter((f) => f.author === username)
      : allForums;
    const filteredForums = visibleForums.filter(matchesSearch);
    const filteredPendingForums = isMyDiscussionsView
      ? pendingForums.filter(matchesSearch)
      : [];

    const openForum = (id) => {
      if (!isAdminMode && isMyDiscussionsView && pendingForums.some((f) => f.id === id)) {
        return;
      }
      if (isAdminMode) {
        navigate(`/admin/forum/${id}`);
        return;
      }
      navigate(isMyDiscussionsView ? `/forum/${id}?view=mine` : `/forum/${id}`);
    };

    const renderForumCard = (f, forcedStatusLabel = null, extraStatusClass = '', isDisabled = false) => {
      const statusLabel =
        forcedStatusLabel ||
        (f.status === 'approved' ? 'Active' : f.status === 'closed' ? 'Closed' : f.status);
      return (
        <div
          key={f.id}
          className={`fd-forum-list-item ${isDisabled ? 'fd-disabled' : ''}`}
          onClick={() => {
            if (!isDisabled) {
              openForum(f.id);
            }
          }}
          aria-disabled={isDisabled}
          title={isDisabled ? 'Pending discussions are not available until admin approval.' : undefined}
        >
          <div className="fd-forum-list-item-header">
            <h3 className="fd-forum-list-item-title">{f.title}</h3>
            <div className={`fd-forum-list-item-status ${f.status === 'closed' ? 'fd-status-closed' : ''} ${extraStatusClass}`}>
              {statusLabel}
            </div>
          </div>
          <div className="fd-forum-list-item-content">
            <p className="fd-forum-list-item-preview">
              {f.content.length > 150 ? `${f.content.substring(0, 150)}...` : f.content}
            </p>
          </div>
          <div className="fd-forum-list-item-footer">
            <span className="fd-forum-list-item-author">
              <UserAvatarCircle username={f.author} size={22} />
              <span>{f.author === username ? 'You' : f.author}</span>
            </span>
            <span className="fd-forum-list-item-date">
              {new Date(f.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>
      );
    };

    return (
      <div className="fd-forum-list-wrapper">
        <div className="fd-forum-list-header">
          <button
            className="fd-back-btn"
            onClick={() => navigate(isAdminMode ? '/admin' : '/')}
            title={isAdminMode ? "Back to Admin Panel" : "Back to Home"}
          >
            {'<'} {isAdminMode ? 'Back to Admin Panel' : 'Back to Home'}
          </button>
          <h1 className="fd-forum-list-title">
            {isMyDiscussionsView ? 'My Discussions' : 'Community Discussions'}
          </h1>
          {!isAdminMode && (
            <button
              className="fd-view-toggle-btn"
              onClick={() => navigate(isMyDiscussionsView ? '/forum' : '/forum?view=mine')}
            >
              {isMyDiscussionsView ? 'View All' : 'View Mine'}
            </button>
          )}
        </div>

        <div className="fd-forum-list-search">
          <input
            type="text"
            placeholder="Search discussions by title, content, or author..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="fd-search-input"
          />
        </div>

        <div className="fd-forum-list">
          {isMyDiscussionsView && filteredPendingForums.length > 0 && (
            <>
              <h2 className="fd-forum-list-section-title">Pending Review</h2>
              {filteredPendingForums.map((f) => renderForumCard(f, 'Pending', 'fd-status-pending', true))}
            </>
          )}

          {isMyDiscussionsView && filteredForums.length > 0 && (
            <h2 className="fd-forum-list-section-title">Published</h2>
          )}
          {filteredForums.map((f) => renderForumCard(f))}

          {filteredForums.length === 0 && filteredPendingForums.length === 0 && (
            <div className="fd-forum-list-empty">
              No discussions found for this view.
            </div>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="fd-wrapper">
      {/* Sidebar */}
      <div className={`fd-sidebar ${sidebarCollapsed ? 'fd-collapsed' : ''} ${mobileSidebarOpen ? 'fd-mobile-open' : ''}`}>
        <div className="fd-sidebar-header">
          <h3>Discussions</h3>
          <button
            className="fd-sidebar-toggle"
            onClick={() => {
              if (window.innerWidth <= 700) {
                setMobileSidebarOpen(false);
              } else {
                setSidebarCollapsed(!sidebarCollapsed);
              }
            }}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? '\u2192' : '\u2190'}
          </button>
          </div>

        {!sidebarCollapsed && (
          <div className="fd-sidebar-content">
            {/* Search Bar */}
            <div className="fd-sidebar-search">
              <input
                type="text"
                placeholder="Search discussions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="fd-search-input"
              />
            </div>

            {/* Pinned Forums - Only show for regular users, not admin */}
            {!isAdminMode && pinnedForums.length > 0 && (
              <div className="fd-pinned-section">
                <div className="fd-section-header">
                  <span className="fd-pin-icon">{'\u{1F4CD}'}</span>
                  <span>Pinned</span>
                </div>
                <div className="fd-forums-list">
                  {(pinnedForums || [])
                    .filter(f => f.title.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map(f => (
                      <div
                        key={f.id}
                        className={`fd-forum-item fd-pinned ${f.id === forumId ? 'fd-active' : ''} ${f.status === 'closed' ? 'fd-closed-forum' : ''}`}
                        onClick={() => navigateFromSidebar(`/forum/${f.id}`)}
                      >
                        <div className="fd-forum-item-content">
                        <div className="fd-forum-item-title">
                          {f.title}
                          {f.status === 'closed' && <span className="fd-forum-closed-badge">{'\u{1F512}'}</span>}
                        </div>
                        <div className="fd-forum-item-meta">
                          <UserAvatarCircle username={f.author} size={20} />
                          <span>
                            by {f.author} {'\u2022'} {new Date(f.created_at).toLocaleDateString()}
                            {f.status === 'closed' && <span className="fd-forum-status"> {'\u2022'} Closed</span>}
                          </span>
                        </div>
                        </div>
              <button
                          className="fd-unpin-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUnpinForum(f.id);
                          }}
                          title="Unpin discussion"
              >
                          {'\u2715'}
              </button>
            </div>
                    ))}
          </div>
        </div>
            )}

            {/* All Forums */}
            <div className="fd-all-forums-section">
              <div className="fd-section-header">
                <span>All Discussions</span>
            </div>
              <div className="fd-forums-list">
                {allForums
                  .filter(f => isAdminMode || !(pinnedForums || []).some(pf => pf.id === f.id))
                  .filter(f => f.title.toLowerCase().includes(searchTerm.toLowerCase()))
                  .map(f => (
                <div
                      key={f.id}
                      className={`fd-forum-item ${f.id === forumId ? 'fd-active' : ''} ${f.status === 'closed' ? 'fd-closed-forum' : ''}`}
                      onClick={() => navigateFromSidebar(isAdminMode ? `/admin/forum/${f.id}` : `/forum/${f.id}`)}
                >
                      <div className="fd-forum-item-content">
                        <div className="fd-forum-item-title">
                          {f.title}
                          {f.status === 'closed' && <span className="fd-forum-closed-badge">{'\u{1F512}'}</span>}
                        </div>
                        <div className="fd-forum-item-meta">
                          <UserAvatarCircle username={f.author} size={20} />
                          <span>
                            by {f.author} {'\u2022'} {new Date(f.created_at).toLocaleDateString()}
                            {f.status === 'closed' && <span className="fd-forum-status"> {'\u2022'} Closed</span>}
                          </span>
                        </div>
                  </div>
                    {!isAdminMode && (
                      <button
                        className="fd-pin-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePinForum(f);
                        }}
                        title="Pin discussion"
                      >
                        {'\u{1F4CD}'}
                      </button>
                    )}
                    </div>
                  ))}
              </div>
                  </div>
                </div>
          )}
        </div>
      {mobileSidebarOpen && (
        <button
          className="fd-mobile-drawer-overlay"
          aria-label="Close sidebar overlay"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Main Chat Area */}
      <div className="fd-chat-area">
        {/* Header */}
        <div className="fd-chat-header">
          <div className="fd-header-left">
            <button
              className="fd-mobile-drawer-trigger"
              onClick={() => setMobileSidebarOpen(true)}
              title="Open discussions sidebar"
              aria-label="Open discussions sidebar"
            >
              {'\u2630'}
            </button>
            <button
              className="fd-back-btn"
              onClick={() => navigate(isAdminMode ? '/admin/forums' : (isMyDiscussionsView ? '/forum?view=mine' : '/forum'))}
              title="Back to Discussions"
            >
              {'\u2190'}
            </button>
          </div>
          <div className="fd-header-center">
            <h1 className="fd-chat-title">{forum.title}</h1>
            <div className="fd-chat-meta">
              Started by {forum.author} on {formatTime(forum.created_at)}
            </div>
          </div>
          <div className="fd-header-right">
            {forum && forum.author === username && forum.status !== 'closed' && (
              <button
                onClick={handleCloseForum}
                className="fd-close-forum-btn"
                title="Close this forum"
              >
                {'\u{1F512}'} Close Forum
              </button>
            )}
            {forum && forum.status === 'closed' && (
              <div className="fd-closed-indicator">
                {'\u{1F512}'} Closed
              </div>
            )}
          </div>
        </div>

        {/* Original Question */}
        <div className="fd-original-question">
          <div className="fd-question-header">
            <UserAvatarCircle
              username={forum.author}
              size={36}
              className="fd-question-avatar"
            />
            <div className="fd-question-info">
              <div className="fd-question-author">{forum.author}</div>
              <div className="fd-question-time">{formatTime(forum.created_at)}</div>
            </div>
          </div>
          <div className="fd-question-content">
            {forum.content}
          </div>
        </div>

        {/* Messages */}
        <div className="fd-messages-container">
          {messages.map((message) => {
            // In admin mode, admin messages are always "own", otherwise check if author matches username
            const isOwnMessage = isAdminMode 
              ? (message && message.author === 'Admin')
              : (message && message.author === username);
            const displayName = isOwnMessage
              ? (isAdminMode ? 'Admin' : 'You')
              : (message.author || 'Unknown');
            return (
              <div key={message.id} className={`fd-message-row ${isOwnMessage ? 'fd-own-row' : ''}`}>
                <div
                  className={`fd-message ${isOwnMessage ? 'fd-own-message' : 'fd-other-message'}`}
                >
                  <div className="fd-message-header">
                    <UserAvatarCircle
                      username={message.author || displayName}
                      size={30}
                    />
                    <div className="fd-message-author">
                      {displayName}
                    </div>
                    <div className="fd-message-time">
                      {message.created_at ? formatTime(message.created_at) : 'Unknown time'}
                      {message.edited && message.edited_at && (
                        <span className="fd-edited-indicator">
                          {'\u2022'} edited {formatTime(message.edited_at)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="fd-message-content">
                    {message.content || 'No content'}
                  </div>
                </div>

                {/* Action buttons container */}
                {((isOwnMessage || (isAdmin && isAdminMode)) && !editingMessage) && (
                  <div className="fd-message-actions">
                    {/* Edit button for own messages or admin */}
                    {(isOwnMessage || (isAdmin && isAdminMode)) && (
                      <button
                        onClick={() => startEditing(message)}
                        className="fd-edit-after-message"
                        title={isAdmin && isAdminMode ? "Edit message (Admin)" : "Edit message"}
                      >
                        {'\u270F\uFE0F'}
                      </button>
                    )}
                    {/* Delete button - admin can delete any message, regular users only their own */}
                    {(isAdmin && isAdminMode) || (isOwnMessage && !isAdminMode) ? (
                      <button
                        onClick={() => handleDeleteMessage(message.id)}
                        className="fd-delete-message-btn"
                        title={isAdmin && isAdminMode ? "Delete message (Admin)" : "Delete message"}
                      >
                        {'\u{1F5D1}\uFE0F'}
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
          <div ref={messagesEndRef} />
                          </div>

        {/* Message Input */}
        <div className="fd-message-input-container">
          {forum && forum.status === 'closed' && (
            <div className="fd-closed-message-banner">
              {'\u{1F512}'} This forum is closed. No new messages can be posted.
            </div>
          )}
          {editingMessage && (
            <div className="fd-editing-header">
              <span className="fd-editing-text">Editing your message...</span>
              <div className="fd-edit-actions">
                <button
                  type="button"
                  className="fd-cancel-edit-btn"
                  onClick={cancelEditing}
                >
                                  Cancel
                                </button>
                <button
                  onClick={handleSendMessage}
                  className="fd-save-edit-btn"
                  disabled={!newMessage.trim() || sending}
                >
                  {sending ? 'Saving...' : 'Save'}
                                </button>
                              </div>
                            </div>
                          )}
          <div className="fd-message-input-wrapper">
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={
                forum && forum.status === 'closed' 
                  ? 'This forum is closed...' 
                  : editingMessage 
                    ? 'Edit your message...' 
                    : 'Type your message...'
              }
              className="fd-message-input"
                    rows={1}
              disabled={sending || (forum && forum.status === 'closed')}
                  />
            {!editingMessage && (
              <button
                onClick={handleSendMessage}
                className="fd-send-button"
                disabled={!newMessage.trim() || sending || (forum && forum.status === 'closed')}
              >
                {sending ? '...' : 'Send'}
                  </button>
            )}
              </div>
        </div>
      </div>
    </div>
  );
};

export default ForumDiscussion;
