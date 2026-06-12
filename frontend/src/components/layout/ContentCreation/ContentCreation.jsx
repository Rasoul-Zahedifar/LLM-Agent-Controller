// frontend/src/components/layout/ContentCreation/ContentCreation.jsx

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import './style/ContentCreation.css';
import { API_BASE_URL } from '../../../constants/api.constants';
import { MarkdownRenderer } from '../../common/MarkdownRenderer';
import TextBlockEditor from './TextBlockEditor';

const ContentCreation = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [contents, setContents] = useState([]);
  const [filteredContents, setFilteredContents] = useState([]);
  const [selectedContent, setSelectedContent] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Reset form data when modal opens
  useEffect(() => {
    if (showCreateModal) {
      setFormData({
        title: '',
        type: 'system-modeling',
        content: '',
        contentBlocks: []
      });
    }
  }, [showCreateModal]);
  const [userRating, setUserRating] = useState(0);
  const [averageRating, setAverageRating] = useState(null);
  const [ratingCount, setRatingCount] = useState(0);
  const [userComment, setUserComment] = useState('');
  const [comments, setComments] = useState([]);
  const [userContents, setUserContents] = useState([]);
  const [showUserContentsModal, setShowUserContentsModal] = useState(false);
  const [userContentsSortBy, setUserContentsSortBy] = useState('newest');
  const [showEditModal, setShowEditModal] = useState(false);
  const [contentOwnership, setContentOwnership] = useState({});
  const [hoveredRating, setHoveredRating] = useState(0);
  const [uploadProgress, setUploadProgress] = useState({});
  const [ccxMobilePanelOpen, setCcxMobilePanelOpen] = useState(null);
  const didAutoSelectFromSearch = useRef(false);

  // Helper function to format file size
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };
  const [editingContent, setEditingContent] = useState(null);
  const [editFormData, setEditFormData] = useState({
    title: '',
    type: 'tutorial',
    content: '',
    contentBlocks: []
  });

  // Filter and sort user contents
  const filteredUserContents = userContents.filter(content =>
    content.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    content.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    content.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedUserContents = [...filteredUserContents].sort((a, b) => {
    const dateA = new Date(a.created_at);
    const dateB = new Date(b.created_at);

    if (userContentsSortBy === 'newest') {
      return dateB - dateA;
    } else if (userContentsSortBy === 'oldest') {
      return dateA - dateB;
    }
    return 0;
  });

  // Form states for content creation
  const [formData, setFormData] = useState({
    title: '',
    type: 'tutorial',
    content: '',
    contentBlocks: []
  });

  // Fetch all contents and user contents
  useEffect(() => {
    fetchContents();
    fetchUserContents();
  }, []);

  useEffect(() => {
    didAutoSelectFromSearch.current = false;
    const incomingSearch = String(searchParams.get('search') || '').trim();
    if (!incomingSearch) return;
    setSearchQuery(incomingSearch);
  }, [searchParams]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 700) {
        setCcxMobilePanelOpen(null);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Keep modal open on browser back: push state when modal opens, re-push on popstate
  const modalOpen = showCreateModal || showEditModal;
  useEffect(() => {
    if (modalOpen) {
      window.history.pushState({ ccModal: true }, '', window.location.pathname + window.location.search);
    }
  }, [modalOpen]);

  useEffect(() => {
    const handlePopState = () => {
      if (showCreateModal || showEditModal) {
        window.history.pushState({ ccModal: true }, '', window.location.pathname + window.location.search);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [showCreateModal, showEditModal]);

  // Filter contents based on search
  useEffect(() => {
    if (searchQuery.trim()) {
      const filtered = contents.filter(content =>
        content.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        content.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        content.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
        content.author.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredContents(filtered);
    } else {
      setFilteredContents(contents);
    }
  }, [searchQuery, contents]);

  const fetchContents = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/contents`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setContents(data);
        setFilteredContents(data);
      } else {
        setError('Failed to fetch contents');
      }
    } catch (err) {
      setError('Network error occurred');
      console.error('Error fetching contents:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserContents = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/contents/user`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setUserContents(data);
      }
    } catch (err) {
      console.error('Error fetching user contents:', err);
    }
  };

  const checkContentOwnership = async (contentId) => {
    if (contentOwnership[contentId] !== undefined) {
      return contentOwnership[contentId];
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/contents/${contentId}/ownership`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setContentOwnership(prev => ({ ...prev, [contentId]: data.is_owner }));
        return data.is_owner;
      }
    } catch (err) {
      console.error('Error checking ownership:', err);
    }
    return false;
  };

  const handleContentSelect = async (content) => {
    setSelectedContent(content);
    setAverageRating(null);
    setRatingCount(0);
    setUserRating(0);
    // Fetch comments and rating for the selected content
    await fetchComments(content.id);
    await fetchUserRating(content.id);
    // Check ownership
    await checkContentOwnership(content.id);
  };

  const handleMobileContentSelect = async (content) => {
    await handleContentSelect(content);
    if (window.innerWidth <= 700) {
      setCcxMobilePanelOpen(null);
    }
  };

  useEffect(() => {
    if (didAutoSelectFromSearch.current) return;
    if (!contents.length) return;

    const incomingContentId = Number(searchParams.get('contentId') || 0);
    const incomingSearch = String(searchParams.get('search') || '').trim().toLowerCase();
    if (!incomingContentId && !incomingSearch) return;

    let target = null;
    if (incomingContentId > 0) {
      target = contents.find((item) => Number(item?.id) === incomingContentId) || null;
    }

    if (!target && incomingSearch) {
      const ranked = [...contents].sort((a, b) => {
        const aTitle = String(a?.title || '').toLowerCase();
        const bTitle = String(b?.title || '').toLowerCase();
        const aExact = aTitle === incomingSearch ? 1 : 0;
        const bExact = bTitle === incomingSearch ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        const aStarts = aTitle.startsWith(incomingSearch) ? 1 : 0;
        const bStarts = bTitle.startsWith(incomingSearch) ? 1 : 0;
        if (aStarts !== bStarts) return bStarts - aStarts;
        const aIncludes = aTitle.includes(incomingSearch) ? 1 : 0;
        const bIncludes = bTitle.includes(incomingSearch) ? 1 : 0;
        if (aIncludes !== bIncludes) return bIncludes - aIncludes;
        return 0;
      });

      target =
        ranked.find((item) => {
          const title = String(item?.title || '').toLowerCase();
          const body = String(item?.content || '').toLowerCase();
          return title.includes(incomingSearch) || body.includes(incomingSearch);
        }) || null;
    }

    didAutoSelectFromSearch.current = true;
    if (target) {
      handleContentSelect(target);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contents, searchParams]);

  const fetchComments = async (contentId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/contents/${contentId}/comments`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setComments(data);
      }
    } catch (err) {
      console.error('Error fetching comments:', err);
    }
  };

  const fetchUserRating = async (contentId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/contents/${contentId}/rating`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setUserRating(data.user_rating || 0);
        setAverageRating(data.average_rating ?? 0);
        setRatingCount(data.total_ratings ?? 0);
      }
    } catch (err) {
      console.error('Error fetching rating:', err);
    }
  };

  const handleRatingSubmit = async (rating) => {
    if (!selectedContent) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/contents/${selectedContent.id}/rate`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ rating })
      });

      if (response.ok) {
        setUserRating(rating);
        // Refresh content to update average rating
        await fetchContents();
        // Refresh rating data
        await fetchUserRating(selectedContent.id);
      }
    } catch (err) {
      console.error('Error submitting rating:', err);
    }
  };

  const handleCommentSubmit = async () => {
    if (!selectedContent || !userComment.trim()) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/contents/${selectedContent.id}/comments`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ comment: userComment })
      });

      if (response.ok) {
        setUserComment('');
        await fetchComments(selectedContent.id);
      }
    } catch (err) {
      console.error('Error submitting comment:', err);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/comments/${commentId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        await fetchComments(selectedContent.id);
      }
    } catch (err) {
      console.error('Error deleting comment:', err);
    }
  };

  const handleEditContent = (content) => {
    setEditingContent(content);
    setEditFormData({
      title: content.title,
      type: content.type,
      content: content.content,
      contentBlocks: JSON.parse(content.content_blocks || '[]')
    });
    setShowEditModal(true);
  };

  const getContentFromBlocks = (blocks) => {
    const textParts = (blocks || [])
      .filter(b => b.type === 'text' && b.content)
      .map(b => (b.content || '').trim())
      .filter(Boolean);
    return textParts.join('\n\n') || 'Content';
  };

  const handleUpdateContent = async () => {
    if (!editingContent) return;

    if (!editFormData.title.trim()) {
      alert('Please fill in the title');
      return;
    }

    const hasValidBlock = editFormData.contentBlocks.some(block => {
      if (block.type === 'text' && block.content?.trim()) return true;
      if ((block.type === 'video' || block.type === 'image' || block.type === 'document') && (block.file || block.file_id)) return true;
      return false;
    });

    if (!hasValidBlock) {
      alert('Please add content to at least one block');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const submitData = new FormData();

      submitData.append('title', editFormData.title);
      submitData.append('type', editFormData.type);
      submitData.append('content', getContentFromBlocks(editFormData.contentBlocks));

      // Collect files from blocks that have them
      const filesToUpload = [];
      const processedBlocks = editFormData.contentBlocks.map(block => {
        if (block.file) {
          filesToUpload.push(block.file);
          const { file, ...blockWithoutFile } = block;
          return blockWithoutFile;
        }
        return block;
      });

      submitData.append('contentBlocks', JSON.stringify(processedBlocks));
      filesToUpload.forEach(file => {
        submitData.append('files', file);
      });

      const response = await fetch(`${API_BASE_URL}/api/contents/${editingContent.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: submitData
      });

      if (response.ok) {
        const updatedContent = await response.json();
        setShowEditModal(false);
        setEditingContent(null);
        fetchContents();
        fetchUserContents();
        setTimeout(() => handleContentSelect(updatedContent), 100);
      } else {
        const errorData = await response.json();
        console.error('Failed to update content:', errorData);
      }
    } catch (err) {
      console.error('Error updating content:', err);
    }
  };

  const handleDeleteContent = async (contentId) => {
    if (!confirm('Are you sure you want to delete this content? This action cannot be undone.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/contents/${contentId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        fetchContents();
        fetchUserContents();
        if (selectedContent && selectedContent.id === contentId) {
          setSelectedContent(null);
        }
      } else {
        const errorData = await response.json();
        console.error('Failed to delete content:', errorData);
      }
    } catch (err) {
      console.error('Error deleting content:', err);
    }
  };

  const handleCreateContent = async () => {
    if (!formData.title.trim()) {
      alert('Please fill in the title');
      return;
    }

    if (formData.contentBlocks.length === 0) {
      alert('Please add at least one content block (text, image/video, or document)');
      return;
    }

    // Check if at least one block has content
    const hasValidBlock = formData.contentBlocks.some(block => {
      if (block.type === 'text' && block.content.trim()) return true;
      if ((block.type === 'video' || block.type === 'image' || block.type === 'document') && block.file) return true;
      return false;
    });

    if (!hasValidBlock) {
      alert('Please add content to at least one block');
      return;
    }

    // Validate file limits
    let imageCount = 0;
    let documentCount = 0;
    let totalVideoSize = 0;
    const maxVideoSize = 200 * 1024 * 1024; // 200MB
    const maxImageSize = 10 * 1024 * 1024; // 10MB
    const maxDocumentSize = 20 * 1024 * 1024; // 20MB
    const maxImageCount = 3;
    const maxDocumentCount = 5;

    for (const block of formData.contentBlocks) {
      if (block.file) {
        const fileSize = block.file.size;
        const fileName = block.file.name.toLowerCase();

        if (fileName.match(/\.(mp4|webm|ogg|avi|mov)$/)) {
          // Video file
          totalVideoSize += fileSize;
          if (totalVideoSize > maxVideoSize) {
            alert(`Total video size cannot exceed ${maxVideoSize / (1024 * 1024)}MB`);
            return;
          }
        } else if (fileName.match(/\.(jpg|jpeg|png|gif|webp)$/)) {
          // Image file
          imageCount++;
          if (imageCount > maxImageCount) {
            alert(`Maximum ${maxImageCount} images allowed`);
            return;
          }
          if (fileSize > maxImageSize) {
            alert(`Each image cannot exceed ${maxImageSize / (1024 * 1024)}MB`);
            return;
          }
        } else if (fileName.match(/\.(pdf)$/)) {
          // Document file
          documentCount++;
          if (documentCount > maxDocumentCount) {
            alert(`Maximum ${maxDocumentCount} documents allowed`);
            return;
          }
          if (fileSize > maxDocumentSize) {
            alert(`Each document cannot exceed ${maxDocumentSize / (1024 * 1024)}MB`);
            return;
          }
        }
      }
    }

    try {
      const token = localStorage.getItem('token');
      const submitData = new FormData();

      submitData.append('title', formData.title);
      submitData.append('type', formData.type);
      submitData.append('content', getContentFromBlocks(formData.contentBlocks));

      // Collect files from blocks that have them
      const filesToUpload = [];
      const processedBlocks = formData.contentBlocks.map(block => {
        if (block.file) {
          filesToUpload.push(block.file);
          // Create a copy without the file object for JSON serialization
          const { file, ...blockWithoutFile } = block;
          return blockWithoutFile;
        }
        return block;
      });

      submitData.append('contentBlocks', JSON.stringify(processedBlocks));

      // Add files if any
      filesToUpload.forEach((file, index) => {
        submitData.append('files', file);
        // Track upload progress for each file
        setUploadProgress(prev => ({ ...prev, [file.name]: 0 }));
      });

      // Simulate upload progress
      if (filesToUpload.length > 0) {
        let progress = 0;
        const progressInterval = setInterval(() => {
          progress += Math.random() * 15;
          if (progress >= 90) {
            progress = 90;
            clearInterval(progressInterval);
          }
          setUploadProgress(prev =>
            Object.keys(prev).reduce((acc, fileName) => {
              acc[fileName] = Math.min(progress, 90);
              return acc;
            }, {})
          );
        }, 200);
      }

      const response = await fetch(`${API_BASE_URL}/api/contents`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: submitData
      });

      if (response.ok) {
        const newContent = await response.json();
        setShowCreateModal(false);
        setFormData({
          title: '',
          type: 'tutorial',
          content: '',
          contentBlocks: []
        });
        fetchContents();
        fetchUserContents();
        setTimeout(() => handleContentSelect(newContent), 100);

        // Set upload progress to 100%
        setUploadProgress(prev =>
          Object.keys(prev).reduce((acc, fileName) => {
            acc[fileName] = 100;
            return acc;
          }, {})
        );

        // Clear progress after a short delay
        setTimeout(() => {
          setUploadProgress({});
        }, 1000);
      } else {
        const errorData = await response.json();

        // Clear upload progress on error
        setUploadProgress(prev =>
          Object.keys(prev).reduce((acc, fileName) => {
            acc[fileName] = -1; // Error state
            return acc;
          }, {})
        );

        setTimeout(() => {
          setUploadProgress({});
        }, 2000);

        console.error('Failed to create content:', errorData);
      }
    } catch (err) {
      // Clear upload progress on error
      setUploadProgress({});

      console.error('Error creating content:', err);
    }
  };

  const addContentBlock = (type) => {
    const maxTextBlocks = 10;
    const maxVideoBlocks = 2;
    const maxImageBlocks = 3;
    const maxDocumentBlocks = 5;

    const currentBlocksOfType = formData.contentBlocks.filter(block => block.type === type).length;

    if (type === 'text' && currentBlocksOfType >= maxTextBlocks) {
      alert(`Maximum ${maxTextBlocks} text blocks allowed`);
      return;
    }

    if (type === 'video' && currentBlocksOfType >= maxVideoBlocks) {
      alert(`Maximum ${maxVideoBlocks} video blocks allowed`);
      return;
    }

    if (type === 'image' && currentBlocksOfType >= maxImageBlocks) {
      alert(`Maximum ${maxImageBlocks} image blocks allowed`);
      return;
    }

    if (type === 'document' && currentBlocksOfType >= maxDocumentBlocks) {
      alert(`Maximum ${maxDocumentBlocks} document blocks allowed`);
      return;
    }

    const newBlock = {
      id: Date.now(),
      type,
      content: '',
      file: null,
      file_url: null
    };

    setFormData(prev => ({
      ...prev,
      contentBlocks: [...prev.contentBlocks, newBlock]
    }));
  };

  const updateBlock = (blockId, updates) => {
    setFormData(prev => ({
      ...prev,
      contentBlocks: prev.contentBlocks.map(block =>
        block.id === blockId ? { ...block, ...updates } : block
      )
    }));
  };

  const removeBlock = (blockId) => {
    setFormData(prev => ({
      ...prev,
      contentBlocks: prev.contentBlocks.filter(block => block.id !== blockId)
    }));
  };

  const moveBlock = (blockId, direction) => {
    setFormData(prev => {
      const blocks = [...prev.contentBlocks];
      const index = blocks.findIndex(block => block.id === blockId);

      if (direction === 'up' && index > 0) {
        [blocks[index - 1], blocks[index]] = [blocks[index], blocks[index - 1]];
      } else if (direction === 'down' && index < blocks.length - 1) {
        [blocks[index], blocks[index + 1]] = [blocks[index + 1], blocks[index]];
      }

      return { ...prev, contentBlocks: blocks };
    });
  };

  const renderStars = (rating, interactive = false, onRate = null) => {
    return Array.from({ length: 5 }, (_, i) => (
      <span
        key={i}
        className={`cc-rating-star-btn ${i < rating ? 'cc-star-filled' : 'cc-star-empty'} ${interactive && i < (userRating || 0) ? 'cc-star-hover' : ''}`}
        onClick={interactive ? () => onRate && onRate(i + 1) : undefined}
        style={{ cursor: interactive ? 'pointer' : 'default' }}
      >
        ★
      </span>
    ));
  };

  const renderContentBlocks = (contentBlocks) => {
    if (!contentBlocks) return null;

    try {
      const blocks = typeof contentBlocks === 'string' ? JSON.parse(contentBlocks) : contentBlocks;

      if (!Array.isArray(blocks) || blocks.length === 0) {
        return null;
      }

      return (
        <div className="cc-content-blocks-display">
          {blocks.map((block, index) => (
            <div key={index} className="cc-display-block">
              {block.type === 'text' && block.content && (
                <div className="cc-text-block cc-markdown-content">
                  <MarkdownRenderer content={block.content} />
                </div>
              )}

              {block.type === 'video' && block.file_id && (
                <div className="cc-media-block">
                  <video
                    controls
                    style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: '8px' }}
                    preload="metadata"
                  >
                    <source src={`${API_BASE_URL}/api/files/${block.file_id}`} type={`video/${block.file_name?.split('.').pop() || 'mp4'}`} />
                    Your browser does not support the video tag.
                  </video>
                </div>
              )}

              {block.type === 'image' && block.file_id && (
                <div className="cc-media-block">
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <img
                      src={`${API_BASE_URL}/api/files/${block.file_id}`}
                      alt={block.file_name || 'Content image'}
                      style={{
                        maxWidth: '100%',
                        maxHeight: '400px',
                        objectFit: 'contain',
                        display: 'block',
                        borderRadius: '8px'
                      }}
                      loading="lazy"
                      onError={(e) => {
                        console.error('Error loading image:', block.file_id);
                        e.target.style.display = 'none';
                        e.target.nextSibling.style.display = 'flex';
                      }}
                    />
                    <div style={{
                      display: 'none',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '100%',
                      height: '200px',
                      background: '#f7fafc',
                      border: '2px dashed #e2e8f0',
                      borderRadius: '8px',
                      color: '#a0aec0',
                      fontSize: '14px'
                    }}>
                      Failed to load image
                    </div>
                  </div>
                </div>
              )}

              {block.type === 'document' && block.file_id && (
                <div className="cc-document-block">
                  <div className="cc-document-info">
                    <span className="cc-document-icon">📄</span>
                    <span className="cc-document-name">{block.file_name || 'Document'}</span>
                  </div>
                  <a
                    href={`${API_BASE_URL}/api/files/${block.file_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cc-download-btn"
                  >
                    Download
                  </a>
                </div>
              )}

              {(!block.type || (block.type === 'text' && !block.content) || (block.type in ['video', 'image', 'document'] && !block.file_id)) && (
                <div className="cc-text-block">
                  <p><em>Empty content block</em></p>
                </div>
              )}
            </div>
          ))}
        </div>
      );
    } catch (err) {
      console.error('Error parsing content blocks:', err, contentBlocks);
      return <p>Error displaying content blocks</p>;
    }
  };

  const renderBlockPreview = (content) => {
    try {
      const blocks = typeof content.content_blocks === 'string' ? JSON.parse(content.content_blocks) : content.content_blocks;
      if (!blocks || blocks.length === 0) return null;

      const previewBlocks = blocks.slice(0, 3);
      return (
        <div className="cc-content-blocks-preview">
          {previewBlocks.map((block, index) => (
            <div key={index} className="cc-block-preview-item">
              {block.type === 'text' ? '📝 Text' :
               block.type === 'video' ? '🎥 Video' :
               block.type === 'image' ? '🖼️ Image' :
               block.type === 'document' ? '📄 Document' :
               block.type}
            </div>
          ))}
          {blocks.length > 3 && (
            <div className="cc-more-blocks">+{blocks.length - 3} more</div>
          )}
        </div>
      );
    } catch (err) {
      return null;
    }
  };

  if (loading) {
    return (
      <div className="content-creation-page">
        <div className="cc-loading">Loading contents...</div>
      </div>
    );
  }

  return (
    <div className="content-creation-page">
      {/* Back Button */}
      <button
        className="cc-back-button"
        onClick={() => {
          if (showCreateModal || showEditModal) return;
          navigate('/');
        }}
      >
        ← Back to Home
      </button>

      {/* Search Bar */}
      <div className="cc-search-bar">
        <input
          type="text"
          className="cc-search-input"
          placeholder="Search contents..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <button className="cc-search-button">
          Search
        </button>
      </div>

      <div className="ccx-mobile-toolbar">
        <button
          className="ccx-mobile-toolbar-btn ccx-mobile-toolbar-btn-left"
          onClick={() => setCcxMobilePanelOpen('left')}
        >
          All Contents ({filteredContents.length})
        </button>
        <button
          className="ccx-mobile-toolbar-btn ccx-mobile-toolbar-btn-right"
          onClick={() => setCcxMobilePanelOpen('right')}
        >
          My Contents ({filteredUserContents.length})
        </button>
      </div>

      {/* Main Layout */}
      <div className="cc-content-layout">
        {/* Left Sidebar - Content List */}
        <div className={`cc-left-sidebar ${ccxMobilePanelOpen === 'left' ? 'ccx-mobile-open-left' : ''}`}>
          <div className="cc-sidebar-header">
            <h3>All Contents</h3>
            <span className="cc-content-count">{filteredContents.length}</span>
          </div>
          <div className="cc-sidebar-content">
            {filteredContents.length === 0 ? (
              <div className="cc-empty-state">
                <div className="cc-empty-icon">📚</div>
                <div className="cc-empty-text">No contents found</div>
                <div className="cc-empty-subtext">
                  {searchQuery ? 'Try a different search term' : 'Be the first to create content!'}
                </div>
              </div>
            ) : (
              filteredContents.map(content => (
                <div
                  key={content.id}
                  className={`cc-content-item ${selectedContent?.id === content.id ? 'selected' : ''}`}
                  onClick={() => handleMobileContentSelect(content)}
                >
                  <div className="cc-content-item-header">
                    <div className="cc-content-item-meta">
                      <div className="cc-rating-display">
                        <div className="cc-stars">
                          {renderStars(Math.round(content.rating || 0))}
                        </div>
                        <span className="cc-rating-text">
                          {content.rating ? `${content.rating.toFixed(1)} (${content.rating_count || 0})` : 'No ratings'}
                        </span>
                      </div>
                      <span className="cc-content-type">{content.type}</span>
                    </div>
                  </div>
                  <h4 className="cc-content-title">{content.title}</h4>
                  <div className="cc-content-preview">
                    {content.content.substring(0, 100)}...
                  </div>
                  {renderBlockPreview(content)}
                  <div className="cc-content-meta">
                    <span className="cc-content-author">{content.author}</span>
                    <span className="cc-content-date">
                      {new Date(content.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Center Content Area */}
        <div className="cc-center-content">
          {selectedContent ? (
            <div className="cc-content-detail">
              <div className="cc-content-detail-header">
                <div className="cc-content-title-section">
                  <h2>{selectedContent.title}</h2>
                  {selectedContent.updated_at && new Date(selectedContent.updated_at) > new Date(selectedContent.created_at) && (
                    <span className="cc-content-edited-badge">
                      Edited {new Date(selectedContent.updated_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <div className="cc-content-header-right">
                  {contentOwnership[selectedContent.id] && (
                    <div className="cc-content-actions">
                      <button
                        className="cc-edit-btn"
                        onClick={() => handleEditContent(selectedContent)}
                        title="Edit content"
                      >
                        ✏️ Edit
                      </button>
                      <button
                        className="cc-delete-btn"
                        onClick={() => handleDeleteContent(selectedContent.id)}
                        title="Delete content"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  )}
                  <div className="cc-content-detail-meta">
                    <span className="author">{selectedContent.author}</span>
                    <span className="date">{new Date(selectedContent.created_at).toLocaleDateString()}</span>
                    <span className="type">{selectedContent.type}</span>
                  </div>
                </div>
              </div>

              <div className="cc-content-detail-body">
                {renderContentBlocks(selectedContent.content_blocks)}
              </div>

              {/* Rating Section */}
              <div className="cc-rating-section">
                <div className="cc-rating-display-large">
                  <div className="cc-rating-info">
                    <div className="cc-rating-score">
                      {averageRating != null ? Number(averageRating).toFixed(1) : '0.0'}
                    </div>
                    <div className="cc-rating-count">
                      {ratingCount} rating{ratingCount !== 1 ? 's' : ''}
                    </div>
                  </div>
                  <div className="cc-stars-large">
                    {renderStars(Math.round(averageRating ?? 0))}
                  </div>
                </div>

                <div className="cc-rating-input">
                  <span>Rate this content:</span>
                  <div className="cc-rating-stars">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        type="button"
                        className={`cc-rating-star-btn ${star <= (userRating || 0) ? 'cc-star-filled' : 'cc-star-empty'} ${star <= (hoveredRating || 0) ? 'cc-star-hover' : ''}`}
                        onClick={(e) => {
                          e.preventDefault();
                          handleRatingSubmit(star);
                        }}
                        onMouseEnter={() => setHoveredRating(star)}
                        onMouseLeave={() => setHoveredRating(0)}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Comments Section */}
              <div className="cc-comments-section">
                <h3>Comments ({comments.length})</h3>

                <div className="cc-add-comment">
                  <textarea
                    placeholder="Add a comment..."
                    value={userComment}
                    onChange={(e) => setUserComment(e.target.value)}
                    maxLength={500}
                  />
                  <div className="cc-comment-actions">
                    <span className="cc-char-count">
                      {userComment.length}/500
                    </span>
                    <button
                      className="cc-comment-submit-btn"
                      onClick={handleCommentSubmit}
                      disabled={!userComment.trim()}
                    >
                      Post Comment
                    </button>
                  </div>
                </div>

                <div className="cc-comments-list">
                  {comments.length === 0 ? (
                    <div className="cc-no-comments">
                      No comments yet. Be the first to comment!
                    </div>
                  ) : (
                    comments.map(comment => (
                      <div key={comment.id} className="cc-comment">
                        <div className="cc-comment-header">
                          <div className="cc-comment-header-left">
                            <span className="cc-comment-author">
                              {comment.user_id}
                              {comment.user_id === selectedContent.author && (
                                <span className="cc-comment-author-you"> (Author)</span>
                              )}
                            </span>
                            <span className="cc-comment-date">
                              {new Date(comment.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          {comment.user_id === (localStorage.getItem('username') || '') && (
                            <button
                              className="cc-comment-delete-btn"
                              onClick={() => handleDeleteComment(comment.id)}
                              title="Delete comment"
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                        <div className="cc-comment-content">
                          {comment.comment}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="cc-welcome-message">
              <div className="cc-welcome-icon">📚</div>
              <h2>Welcome to Content Creation</h2>
              <p>Select a content from the left sidebar to view it, or create your own content to share with others.</p>
            </div>
          )}
        </div>

        {/* Right Sidebar - User Contents */}
        <div className={`cc-right-sidebar ${ccxMobilePanelOpen === 'right' ? 'ccx-mobile-open-right' : ''}`}>
          <div className="cc-sidebar-header">
            <h3>My Contents</h3>
            <span className="cc-content-count">{filteredUserContents.length}</span>
          </div>
          <div className="cc-sidebar-content">
            {userContents.length === 0 ? (
              <div className="cc-empty-state">
                <div className="cc-empty-icon">📝</div>
                <div className="cc-empty-text">No contents yet</div>
                <div className="cc-empty-subtext">Create your first content!</div>
              </div>
            ) : (
              <>
                {filteredUserContents.slice(0, 4).map(content => (
                  <div
                    key={content.id}
                    className={`cc-content-item ${selectedContent?.id === content.id ? 'selected' : ''}`}
                    onClick={() => handleMobileContentSelect(content)}
                  >
                    <div className="cc-content-item-header">
                      <div className="cc-content-item-meta">
                        <span className="cc-content-type">{content.type}</span>
                      </div>
                    </div>
                    <h4 className="cc-content-title">{content.title}</h4>
                    <div className="cc-content-preview">
                      {content.content.substring(0, 40)}...
                    </div>
                  </div>
                ))}
                {filteredUserContents.length > 4 && (
                  <button
                    onClick={() => setShowUserContentsModal(true)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      margin: '8px 0',
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: '600'
                    }}
                  >
                    View All ({filteredUserContents.length})
                  </button>
                )}
              </>
            )}
            <button
              className="cc-create-content-button"
              onClick={() => setShowCreateModal(true)}
            >
              + Create New Content
            </button>
          </div>
        </div>
      </div>
      {ccxMobilePanelOpen && (
        <button
          className="ccx-mobile-overlay"
          aria-label="Close mobile side panel"
          onClick={() => setCcxMobilePanelOpen(null)}
        />
      )}

      {/* User Contents Modal */}
      {showUserContentsModal && (
        <div className="cc-modal-overlay" onClick={() => setShowUserContentsModal(false)}>
          <div className="cc-modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '800px', maxHeight: '80vh' }}>
            <div className="cc-modal-header">
              <h2>My Contents ({sortedUserContents.length})</h2>
              <button
                className="cc-modal-close"
                onClick={() => setShowUserContentsModal(false)}
              >
                ×
              </button>
            </div>

            <div style={{ padding: '20px', maxHeight: '60vh', overflowY: 'auto' }}>
              {/* Sort Controls */}
              <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', alignItems: 'center' }}>
                <label style={{ fontSize: '14px', fontWeight: '600', color: '#2d3748' }}>Sort by:</label>
                <select
                  value={userContentsSortBy}
                  onChange={(e) => setUserContentsSortBy(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    border: '2px solid #e2e8f0',
                    borderRadius: '6px',
                    fontSize: '14px'
                  }}
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>

              {/* Contents List */}
              <div style={{ display: 'grid', gap: '15px' }}>
                {sortedUserContents.length === 0 && searchQuery ? (
                  <div style={{ textAlign: 'center', padding: '40px', color: '#718096' }}>
                    No contents match your search: "{searchQuery}"
                  </div>
                ) : (
                  sortedUserContents.map(content => (
                    <div
                      key={content.id}
                      className={`cc-content-item ${selectedContent?.id === content.id ? 'selected' : ''}`}
                      onClick={() => {
                        handleContentSelect(content);
                        setShowUserContentsModal(false);
                      }}
                      style={{ margin: 0, cursor: 'pointer' }}
                    >
                      <div className="cc-content-item-header">
                        <div className="cc-content-item-meta">
                          <span className="cc-content-type">{content.type}</span>
                          <span className="cc-content-date" style={{ fontSize: '11px', color: '#a0aec0' }}>
                            {new Date(content.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <h4 className="cc-content-title" style={{ fontSize: '16px', margin: '8px 0' }}>
                        {content.title}
                      </h4>
                      <div className="cc-content-preview" style={{ fontSize: '13px', color: '#718096' }}>
                        {content.content.substring(0, 100)}...
                      </div>
                    </div>
                  ))
                )}
              </div>

              {userContents.length === 0 && !searchQuery && (
                <div className="cc-empty-state" style={{ padding: '40px 20px' }}>
                  <div className="cc-empty-icon">📝</div>
                  <div className="cc-empty-text">No contents yet</div>
                  <div className="cc-empty-subtext">Create your first content!</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Content Modal */}
      {showEditModal && editingContent && (
        <div className="cc-modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="cc-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="cc-modal-header">
              <h2>Edit Content</h2>
              <button
                className="cc-modal-close"
                onClick={() => setShowEditModal(false)}
              >
                ×
              </button>
            </div>

            <div className="cc-content-form">
              <div className="cc-form-row">
                <div className="cc-form-group">
                  <label>Title *</label>
                  <input
                    type="text"
                    value={editFormData.title}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Enter content title (max 50 characters)"
                    maxLength={50}
                  />
                  <span className="cc-char-count">{editFormData.title.length}/50</span>
                </div>
                <div className="cc-form-group">
                  <label>Content Type *</label>
                  <select
                    value={editFormData.type}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, type: e.target.value }))}
                  >
                    <option value="system-modeling">System Modeling</option>
                    <option value="state-space">State Space Analysis</option>
                    <option value="transfer-functions">Transfer Functions</option>
                    <option value="stability-analysis">Stability Analysis</option>
                    <option value="time-domain">Time Domain Analysis</option>
                    <option value="frequency-domain">Frequency Domain Analysis</option>
                    <option value="root-locus">Root Locus</option>
                    <option value="bode-plots">Bode Plots</option>
                    <option value="nyquist-plots">Nyquist Plots</option>
                    <option value="pid-control">PID Control</option>
                    <option value="state-feedback">State Feedback</option>
                    <option value="observers">Observers</option>
                    <option value="optimal-control">Optimal Control</option>
                    <option value="robust-control">Robust Control</option>
                    <option value="tutorial">Tutorial</option>
                    <option value="article">Article</option>
                    <option value="guide">Guide</option>
                    <option value="reference">Reference</option>
                    <option value="example">Example</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              {/* Block Builder */}
              <div className="cc-block-builder">
                <div className="cc-block-controls">
                  <h3>Add Content Blocks</h3>
                  <div style={{ marginBottom: '15px', fontSize: '14px', color: '#666' }}>
                    <div><strong>Block Limits:</strong></div>
                    <div>• Text: Max 10 blocks</div>
                    <div>• Video: Max 2 blocks</div>
                    <div>• Image: Max 3 blocks</div>
                    <div>• Document: Max 5 blocks</div>
                    <div><strong>File Limits:</strong></div>
                    <div>• Video: Max 200MB total</div>
                    <div>• Image: Max 10MB each</div>
                    <div>• Document: Max 20MB each (.txt, .doc, .docx, .ppt, .pptx, .pdf)</div>
                  </div>
                  <div className="cc-block-buttons">
                    <button
                      className="cc-add-block-btn"
                      onClick={() => {
                        if (editFormData.contentBlocks.filter(block => block.type === 'text').length >= 10) {
                          alert('Maximum 10 text blocks allowed');
                          return;
                        }
                        const newBlock = {
                          id: Date.now(),
                          type: 'text',
                          content: '',
                          file: null,
                          file_url: null
                        };
                        setEditFormData(prev => ({
                          ...prev,
                          contentBlocks: [...prev.contentBlocks, newBlock]
                        }));
                      }}
                      disabled={editFormData.contentBlocks.filter(block => block.type === 'text').length >= 10}
                    >
                      📝 Add Text ({editFormData.contentBlocks.filter(block => block.type === 'text').length}/10)
                    </button>
                    <button
                      className="cc-add-block-btn"
                      onClick={() => {
                        if (editFormData.contentBlocks.filter(block => block.type === 'video').length >= 2) {
                          alert('Maximum 2 video blocks allowed');
                          return;
                        }
                        const newBlock = {
                          id: Date.now(),
                          type: 'video',
                          content: '',
                          file: null,
                          file_url: null
                        };
                        setEditFormData(prev => ({
                          ...prev,
                          contentBlocks: [...prev.contentBlocks, newBlock]
                        }));
                      }}
                      disabled={editFormData.contentBlocks.filter(block => block.type === 'video').length >= 2}
                    >
                      🎥 Add Video ({editFormData.contentBlocks.filter(block => block.type === 'video').length}/2)
                    </button>
                    <button
                      className="cc-add-block-btn"
                      onClick={() => {
                        if (editFormData.contentBlocks.filter(block => block.type === 'image').length >= 3) {
                          alert('Maximum 3 image blocks allowed');
                          return;
                        }
                        const newBlock = {
                          id: Date.now(),
                          type: 'image',
                          content: '',
                          file: null,
                          file_url: null
                        };
                        setEditFormData(prev => ({
                          ...prev,
                          contentBlocks: [...prev.contentBlocks, newBlock]
                        }));
                      }}
                      disabled={editFormData.contentBlocks.filter(block => block.type === 'image').length >= 3}
                    >
                      🖼️ Add Image ({editFormData.contentBlocks.filter(block => block.type === 'image').length}/3)
                    </button>
                    <button
                      className="cc-add-block-btn"
                      onClick={() => {
                        if (editFormData.contentBlocks.filter(block => block.type === 'document').length >= 5) {
                          alert('Maximum 5 document blocks allowed');
                          return;
                        }
                        const newBlock = {
                          id: Date.now(),
                          type: 'document',
                          content: '',
                          file: null,
                          file_url: null
                        };
                        setEditFormData(prev => ({
                          ...prev,
                          contentBlocks: [...prev.contentBlocks, newBlock]
                        }));
                      }}
                      disabled={editFormData.contentBlocks.filter(block => block.type === 'document').length >= 5}
                    >
                      📄 Add Document ({editFormData.contentBlocks.filter(block => block.type === 'document').length}/5)
                    </button>
                  </div>
                </div>

                <div className="cc-blocks-container">
                  {editFormData.contentBlocks.length === 0 ? (
                    <div className="cc-empty-blocks">
                      <div className="cc-empty-icon">📦</div>
                      <p>No content blocks added yet</p>
                      <small>Use the buttons above to add text, images, videos, or documents</small>
                    </div>
                  ) : (
                    editFormData.contentBlocks.map((block, index) => (
                      <div key={block.id} className="cc-content-block">
                        <div className="cc-block-header">
                          <span className="cc-block-type">
                            {block.type === 'text' && '📝 Text Block'}
                            {block.type === 'video' && '🎥 Video Block'}
                            {block.type === 'image' && '🖼️ Image Block'}
                            {block.type === 'document' && '📄 Document Block'}
                          </span>
                          <div className="cc-block-actions">
                            <button
                              className="cc-block-move-btn"
                              onClick={() => {
                                const blocks = [...editFormData.contentBlocks];
                                if (index > 0) {
                                  [blocks[index - 1], blocks[index]] = [blocks[index], blocks[index - 1]];
                                  setEditFormData(prev => ({ ...prev, contentBlocks: blocks }));
                                }
                              }}
                              disabled={index === 0}
                              title="Move up"
                            >
                              ↑
                            </button>
                            <button
                              className="cc-block-move-btn"
                              onClick={() => {
                                const blocks = [...editFormData.contentBlocks];
                                if (index < blocks.length - 1) {
                                  [blocks[index], blocks[index + 1]] = [blocks[index + 1], blocks[index]];
                                  setEditFormData(prev => ({ ...prev, contentBlocks: blocks }));
                                }
                              }}
                              disabled={index === editFormData.contentBlocks.length - 1}
                              title="Move down"
                            >
                              ↓
                            </button>
                            <button
                              className="cc-block-remove-btn"
                              onClick={() => {
                                setEditFormData(prev => ({
                                  ...prev,
                                  contentBlocks: prev.contentBlocks.filter(b => b.id !== block.id)
                                }));
                              }}
                              title="Remove block"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                        <div className="cc-block-content">
                          {block.type === 'text' && (
                            <TextBlockEditor
                              value={block.content || ''}
                              onChange={(newContent) => {
                                const blocks = [...editFormData.contentBlocks];
                                blocks[index].content = newContent;
                                setEditFormData(prev => ({ ...prev, contentBlocks: blocks }));
                              }}
                              placeholder="Enter text content..."
                            />
                          )}

                          {(block.type === 'video' || block.type === 'image' || block.type === 'document') && (
                            <div className="cc-file-upload">
                              {block.file_name ? (
                                <div className="cc-file-preview">
                                  <span className="cc-file-name">{block.file_name}</span>
                                  <button
                                    onClick={() => {
                                      const blocks = [...editFormData.contentBlocks];
                                      blocks[index].file = null;
                                      blocks[index].file_name = null;
                                      setEditFormData(prev => ({ ...prev, contentBlocks: blocks }));
                                    }}
                                  >
                                    ×
                                  </button>
                                </div>
                              ) : (
                                <div className="cc-file-placeholder">
                                  <input
                                    type="file"
                                    accept={block.type === 'video' ? 'video/*' : block.type === 'image' ? 'image/*' : '.txt,.doc,.docx,.ppt,.pptx,.pdf'}
                                    onChange={(e) => {
                                      const file = e.target.files[0];
                                      if (file) {
                                        // Validate file type
                                        const fileName = file.name.toLowerCase();
                                        let isValidType = false;

                                        if (block.type === 'video') {
                                          isValidType = /\.(mp4|webm|ogg|avi|mov)$/i.test(fileName);
                                          if (!isValidType) {
                                            alert('Only video files are allowed for video blocks');
                                            return;
                                          }
                                        } else if (block.type === 'image') {
                                          isValidType = /\.(jpg|jpeg|png|gif|webp)$/i.test(fileName);
                                          if (!isValidType) {
                                            alert('Only image files are allowed for image blocks');
                                            return;
                                          }
                                        } else if (block.type === 'document') {
                                          isValidType = /\.(txt|doc|docx|ppt|pptx|pdf)$/i.test(fileName);
                                          if (!isValidType) {
                                            alert('Only txt, word, powerpoint, and pdf files are allowed for document blocks');
                                            return;
                                          }
                                        }

                                        const blocks = [...editFormData.contentBlocks];
                                        blocks[index].file = file;
                                        blocks[index].file_name = file.name;
                                        setEditFormData(prev => ({ ...prev, contentBlocks: blocks }));
                                      }
                                    }}
                                    style={{ display: 'none' }}
                                    id={`edit-file-${block.id}`}
                                  />
                                  <label htmlFor={`edit-file-${block.id}`} style={{ cursor: 'pointer', width: '100%' }}>
                                    Click to select {block.type === 'media' ? 'image/video' : 'file'}
                                  </label>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="cc-modal-actions">
                <button
                  className="cc-cancel-btn"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
                <button
                  className="cc-submit-btn"
                  onClick={handleUpdateContent}
                  disabled={!editFormData.title.trim() || !editFormData.contentBlocks.some(block => (block.type === 'text' && block.content?.trim()) || ((block.type === 'video' || block.type === 'image' || block.type === 'document') && (block.file || block.file_id)))}
                >
                  Update Content
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Content Modal */}
      {showCreateModal && (
        <div className="cc-modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="cc-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="cc-modal-header">
              <h2>Create New Content</h2>
              <button
                className="cc-modal-close"
                onClick={() => setShowCreateModal(false)}
              >
                ×
              </button>
            </div>

            <div className="cc-content-form">
              <div className="cc-form-row">
                <div className="cc-form-group">
                  <label>Title *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Enter content title (max 50 characters)"
                    maxLength={50}
                  />
                  <span className="cc-char-count">{formData.title.length}/50</span>
                </div>
                <div className="cc-form-group">
                  <label>Content Type *</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value }))}
                  >
                    <option value="system-modeling">System Modeling</option>
                    <option value="state-space">State Space Analysis</option>
                    <option value="transfer-functions">Transfer Functions</option>
                    <option value="stability-analysis">Stability Analysis</option>
                    <option value="time-domain">Time Domain Analysis</option>
                    <option value="frequency-domain">Frequency Domain Analysis</option>
                    <option value="root-locus">Root Locus</option>
                    <option value="bode-plots">Bode Plots</option>
                    <option value="nyquist-plots">Nyquist Plots</option>
                    <option value="pid-control">PID Control</option>
                    <option value="state-feedback">State Feedback</option>
                    <option value="observers">Observers</option>
                    <option value="optimal-control">Optimal Control</option>
                    <option value="robust-control">Robust Control</option>
                    <option value="tutorial">Tutorial</option>
                    <option value="article">Article</option>
                    <option value="guide">Guide</option>
                    <option value="reference">Reference</option>
                    <option value="example">Example</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              {/* Block Builder */}
              <div className="cc-block-builder">
                <div className="cc-block-controls">
                  <h3>Add Content Blocks</h3>
                  <div style={{ marginBottom: '15px', fontSize: '14px', color: '#666' }}>
                    <div><strong>Block Limits:</strong></div>
                    <div>• Text: Max 10 blocks</div>
                    <div>• Video: Max 2 blocks</div>
                    <div>• Image: Max 3 blocks</div>
                    <div>• Document: Max 5 blocks</div>
                    <div><strong>File Limits:</strong></div>
                    <div>• Video: Max 200MB total</div>
                    <div>• Image: Max 10MB each</div>
                    <div>• Document: Max 20MB each (.txt, .doc, .docx, .ppt, .pptx, .pdf)</div>
                  </div>
                  <div className="cc-block-buttons">
                    <button
                      className="cc-add-block-btn"
                      onClick={() => addContentBlock('text')}
                      disabled={formData.contentBlocks.filter(block => block.type === 'text').length >= 10}
                      title={formData.contentBlocks.filter(block => block.type === 'text').length >= 10 ? 'Maximum 10 text blocks allowed' : 'Add Text Block'}
                    >
                      📝 Add Text ({formData.contentBlocks.filter(block => block.type === 'text').length}/10)
                    </button>
                    <button
                      className="cc-add-block-btn"
                      onClick={() => addContentBlock('video')}
                      disabled={formData.contentBlocks.filter(block => block.type === 'video').length >= 2}
                    title={formData.contentBlocks.filter(block => block.type === 'video').length >= 2 ? 'Maximum 2 video blocks allowed' : 'Add Video Block'}
                    >
                      🎥 Add Video ({formData.contentBlocks.filter(block => block.type === 'video').length}/2)
                    </button>
                    <button
                      className="cc-add-block-btn"
                      onClick={() => addContentBlock('image')}
                      disabled={formData.contentBlocks.filter(block => block.type === 'image').length >= 3}
                      title={formData.contentBlocks.filter(block => block.type === 'image').length >= 3 ? 'Maximum 3 image blocks allowed' : 'Add Image Block'}
                    >
                      🖼️ Add Image ({formData.contentBlocks.filter(block => block.type === 'image').length}/3)
                    </button>
                    <button
                      className="cc-add-block-btn"
                      onClick={() => addContentBlock('document')}
                      disabled={formData.contentBlocks.filter(block => block.type === 'document').length >= 5}
                      title={formData.contentBlocks.filter(block => block.type === 'document').length >= 5 ? 'Maximum 5 document blocks allowed' : 'Add Document'}
                    >
                      📄 Add Document ({formData.contentBlocks.filter(block => block.type === 'document').length}/5)
                    </button>
                  </div>
                </div>

                <div className="cc-blocks-container">
                  {formData.contentBlocks.length === 0 ? (
                    <div className="cc-empty-blocks">
                      <div className="cc-empty-icon">📦</div>
                      <p>No content blocks added yet</p>
                      <small>Use the buttons above to add text, images, videos, or documents</small>
                    </div>
                  ) : (
                    formData.contentBlocks.map((block, index) => (
                      <div key={block.id} className="cc-content-block">
                        <div className="cc-block-header">
                          <span className="cc-block-type">
                            {block.type === 'text' && '📝 Text Block'}
                            {block.type === 'video' && '🎥 Video Block'}
                            {block.type === 'image' && '🖼️ Image Block'}
                            {block.type === 'document' && '📄 Document Block'}
                          </span>
                          <div className="cc-block-actions">
                            <button
                              className="cc-block-move-btn"
                              onClick={() => moveBlock(block.id, 'up')}
                              disabled={index === 0}
                              title="Move up"
                            >
                              ↑
                            </button>
                            <button
                              className="cc-block-move-btn"
                              onClick={() => moveBlock(block.id, 'down')}
                              disabled={index === formData.contentBlocks.length - 1}
                              title="Move down"
                            >
                              ↓
                            </button>
                            <button
                              className="cc-block-remove-btn"
                              onClick={() => removeBlock(block.id)}
                              title="Remove block"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                        <div className="cc-block-content">
                          {block.type === 'text' && (
                            <TextBlockEditor
                              value={block.content || ''}
                              onChange={(newContent) => updateBlock(block.id, { content: newContent })}
                              placeholder="Enter text content..."
                            />
                          )}

                          {(block.type === 'video' || block.type === 'image' || block.type === 'document') && (
                            <div className="cc-file-upload">
                              {block.file ? (
                                <div className="cc-file-preview">
                                  <span className="cc-file-name">{block.file.name}</span>
                                  <button
                                    onClick={() => updateBlock(block.id, { file: null, file_name: null })}
                                  >
                                    ×
                                  </button>
                                </div>
                              ) : (
                                <div className="cc-file-placeholder">
                                  <input
                                    type="file"
                                    accept={block.type === 'video' ? 'video/*' : block.type === 'image' ? 'image/*' : '.txt,.doc,.docx,.ppt,.pptx,.pdf'}
                                    onChange={(e) => {
                                      const file = e.target.files[0];
                                      if (file) {
                                        // Validate file type
                                        const fileName = file.name.toLowerCase();
                                        let isValidType = false;

                                        if (block.type === 'video') {
                                          isValidType = /\.(mp4|webm|ogg|avi|mov)$/i.test(fileName);
                                          if (!isValidType) {
                                            alert('Only video files are allowed for video blocks');
                                            return;
                                          }
                                        } else if (block.type === 'image') {
                                          isValidType = /\.(jpg|jpeg|png|gif|webp)$/i.test(fileName);
                                          if (!isValidType) {
                                            alert('Only image files are allowed for image blocks');
                                            return;
                                          }
                                        } else if (block.type === 'document') {
                                          isValidType = /\.(txt|doc|docx|ppt|pptx|pdf)$/i.test(fileName);
                                          if (!isValidType) {
                                            alert('Only txt, word, powerpoint, and pdf files are allowed for document blocks');
                                            return;
                                          }
                                        }

                                        updateBlock(block.id, {
                                          file,
                                          file_name: file.name
                                        });
                                      }
                                    }}
                                    style={{ display: 'none' }}
                                    id={`file-${block.id}`}
                                  />
                                  <label htmlFor={`file-${block.id}`} style={{ cursor: 'pointer', width: '100%' }}>
                                    Click to select {block.type === 'media' ? 'image/video' : 'file'}
                                  </label>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Upload Progress */}
              {Object.keys(uploadProgress).length > 0 && (
                <div style={{ marginBottom: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <h4 style={{ margin: '0 0 10px 0', color: '#2d3748' }}>Uploading Files...</h4>
                  {Object.entries(uploadProgress).map(([fileName, progress]) => {
                    // Find file size from formData
                    const fileBlock = formData.contentBlocks.find(block =>
                      block.file && block.file.name === fileName
                    );
                    const fileSize = fileBlock ? formatFileSize(fileBlock.file.size) : '';

                    const isError = progress === -1;
                    const displayProgress = isError ? 100 : progress;

                    return (
                      <div key={fileName} style={{ marginBottom: '8px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: isError ? '#e53e3e' : '#718096', marginBottom: '4px' }}>
                          <span style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {fileName}
                          </span>
                          <span>{isError ? 'Failed' : `${displayProgress}%`} {fileSize && `(${fileSize})`}</span>
                        </div>
                        <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${displayProgress}%`,
                              height: '100%',
                              background: isError ? 'linear-gradient(90deg, #e53e3e, #fc8181)' : 'linear-gradient(90deg, #3182ce, #63b3ed)',
                              borderRadius: '4px',
                              transition: 'width 0.3s ease'
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="cc-modal-actions">
                <button
                  className="cc-cancel-btn"
                  onClick={() => setShowCreateModal(false)}
                  disabled={Object.keys(uploadProgress).length > 0}
                >
                  Cancel
                </button>
                <button
                  className="cc-submit-btn"
                  onClick={handleCreateContent}
                  disabled={!formData.title.trim() || formData.contentBlocks.length === 0 || !formData.contentBlocks.some(block => (block.type === 'text' && block.content.trim()) || ((block.type === 'video' || block.type === 'image' || block.type === 'document') && block.file)) || Object.keys(uploadProgress).length > 0}
                  title={
                    Object.keys(uploadProgress).some(([_, progress]) => progress === -1) ? 'Upload failed - check file types and sizes' :
                    Object.keys(uploadProgress).length > 0 ? 'Uploading files...' :
                    !formData.title.trim() ? 'Title is required' :
                    formData.contentBlocks.length === 0 ? 'Add at least one content block' :
                    !formData.contentBlocks.some(block => (block.type === 'text' && block.content.trim()) || ((block.type === 'video' || block.type === 'image' || block.type === 'document') && block.file)) ? 'Add content to at least one block' :
                    'Create Content'
                  }
                >
                  {Object.keys(uploadProgress).length > 0 ? 'Uploading...' : 'Create Content'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContentCreation;
