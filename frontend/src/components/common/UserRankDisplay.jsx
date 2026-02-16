// frontend/src/components/common/UserRankDisplay.jsx

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { API_BASE_URL, STORAGE_KEYS, MAX_IMAGE_SIZE, ALLOWED_IMAGE_TYPES } from '../../constants/constants';
import './UserRankDisplay.css';

const AVATAR_PALETTES = [
  {
    bg: 'linear-gradient(135deg, #0f172a, #1d4ed8)',
    border: 'rgba(129, 140, 248, 0.9)',
    text: '#e0f2fe',
  },
  {
    bg: 'linear-gradient(135deg, #022c22, #059669)',
    border: 'rgba(45, 212, 191, 0.9)',
    text: '#d1fae5',
  },
  {
    bg: 'linear-gradient(135deg, #312e81, #7c3aed)',
    border: 'rgba(167, 139, 250, 0.9)',
    text: '#ede9fe',
  },
  {
    bg: 'linear-gradient(135deg, #451a03, #f97316)',
    border: 'rgba(251, 191, 36, 0.9)',
    text: '#fef9c3',
  },
  {
    bg: 'linear-gradient(135deg, #1e293b, #0ea5e9)',
    border: 'rgba(56, 189, 248, 0.9)',
    text: '#e0f2fe',
  },
  {
    bg: 'linear-gradient(135deg, #111827, #ec4899)',
    border: 'rgba(244, 114, 182, 0.9)',
    text: '#fdf2f8',
  },
];

const getInitialAvatarColors = (name) => {
  if (!name) return AVATAR_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const idx = hash % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[idx];
};

const UserRankDisplay = ({ score, loading = false, username }) => {
  const [displayUsername, setDisplayUsername] = useState('Player');
  const [isTeacherUser, setIsTeacherUser] = useState(false);
  const [avatarState, setAvatarState] = useState({
    image: null,
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
  });
  const [isEditingAvatar, setIsEditingAvatar] = useState(false);
  const [homeRect, setHomeRect] = useState(null);
  const [isDraggingAvatar, setIsDraggingAvatar] = useState(false);
  const avatarDragStartRef = useRef(null);
  const avatarFileInputRef = useRef(null);
  const avatarObjectUrlRef = useRef(null);

  useEffect(() => {
    // Get username from localStorage or props
    const storedUsername = localStorage.getItem('username') || username || 'Player';
    setDisplayUsername(storedUsername);

    try {
      const profileRaw = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
      const profile = profileRaw ? JSON.parse(profileRaw) : null;
      const profileUsername = String(profile?.username || '').toLowerCase();
      const activeUsername = String(storedUsername || '').toLowerCase();
      setIsTeacherUser(profileUsername === activeUsername && profile?.is_teacher === true);
    } catch {
      setIsTeacherUser(false);
    }
  }, [username]);

  // Load avatar from backend on mount
  useEffect(() => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (!token) return;

    let cancelled = false;

    const loadAvatar = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/user/avatar`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!res.ok || res.status === 204) {
          return;
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);

        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }

        if (avatarObjectUrlRef.current) {
          URL.revokeObjectURL(avatarObjectUrlRef.current);
        }
        avatarObjectUrlRef.current = url;

        const headerScale = parseFloat(res.headers.get('x-avatar-scale') || '1') || 1;
        const headerOffsetX = parseFloat(res.headers.get('x-avatar-offset-x') || '0') || 0;
        const headerOffsetY = parseFloat(res.headers.get('x-avatar-offset-y') || '0') || 0;

        setAvatarState((prev) => ({
          ...prev,
          image: url,
          scale: headerScale,
          offsetX: headerOffsetX,
          offsetY: headerOffsetY,
        }));
      } catch (error) {
        console.error('Failed to load avatar', error);
      }
    };

    loadAvatar();

    return () => {
      cancelled = true;
      if (avatarObjectUrlRef.current) {
        URL.revokeObjectURL(avatarObjectUrlRef.current);
        avatarObjectUrlRef.current = null;
      }
    };
  }, []);

  const saveAvatarToServer = async (imageSource, cropState) => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (!token) return;

    try {
      if (!imageSource) {
        await fetch(`${API_BASE_URL}/api/user/avatar`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        return;
      }

      const fetched = await fetch(imageSource);
      const blob = await fetched.blob();

      if (blob.size > MAX_IMAGE_SIZE) {
        console.warn('Avatar image is too large');
        return;
      }

      if (ALLOWED_IMAGE_TYPES && ALLOWED_IMAGE_TYPES.length && !ALLOWED_IMAGE_TYPES.includes(blob.type)) {
        console.warn('Unsupported avatar image type');
        return;
      }

      const ext = (blob.type && blob.type.split('/')[1]) || 'png';
      const formData = new FormData();
      formData.append('file', blob, `avatar.${ext}`);
      if (cropState) {
        formData.append('scale', String(cropState.scale ?? 1));
        formData.append('offset_x', String(cropState.offsetX ?? 0));
        formData.append('offset_y', String(cropState.offsetY ?? 0));
      }

      await fetch(`${API_BASE_URL}/api/user/avatar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
    } catch (error) {
      console.error('Failed to save avatar', error);
    }
  };

  const handleAvatarFileChange = (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    if (file.size > MAX_IMAGE_SIZE) {
      console.warn('Avatar image is too large');
      return;
    }

    if (ALLOWED_IMAGE_TYPES && ALLOWED_IMAGE_TYPES.length && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
      console.warn('Unsupported avatar image type');
      return;
    }

    if (avatarObjectUrlRef.current) {
      URL.revokeObjectURL(avatarObjectUrlRef.current);
      avatarObjectUrlRef.current = null;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAvatarState({
        image: reader.result,
        scale: 1.0,
        offsetX: 0,
        offsetY: 0,
      });
      setIsEditingAvatar(true);
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarOpen = () => {
    if (!avatarState.image) {
      if (avatarFileInputRef.current) {
        avatarFileInputRef.current.click();
      }
      return;
    }
    setIsEditingAvatar(true);
  };

  const handleAvatarClear = () => {
    saveAvatarToServer(null);
    setAvatarState({
      image: null,
      scale: 1.15,
      offsetX: 0,
      offsetY: 0,
    });
    setIsEditingAvatar(false);
    if (avatarFileInputRef.current) {
      avatarFileInputRef.current.value = '';
    }
  };

  const handleAvatarZoomChange = (event) => {
    const nextScale = Number(event.target.value) || 1;
    const clamped = Math.min(1.5, Math.max(0.5, nextScale));
    setAvatarState((prev) => ({
      ...prev,
      scale: clamped,
    }));
  };

  const handleAvatarDragStart = (event) => {
    if (!avatarState.image) return;
    event.preventDefault();
    const point = event.touches ? event.touches[0] : event;
    avatarDragStartRef.current = {
      x: point.clientX,
      y: point.clientY,
      offsetX: avatarState.offsetX,
      offsetY: avatarState.offsetY,
    };
    setIsDraggingAvatar(true);
  };

  const handleAvatarDragMove = (event) => {
    if (!isDraggingAvatar || !avatarDragStartRef.current) return;
    event.preventDefault();
    const point = event.touches ? event.touches[0] : event;
    const dx = point.clientX - avatarDragStartRef.current.x;
    const dy = point.clientY - avatarDragStartRef.current.y;

    setAvatarState((prev) => ({
      ...prev,
      offsetX: avatarDragStartRef.current.offsetX + dx,
      offsetY: avatarDragStartRef.current.offsetY + dy,
    }));
  };

  const handleAvatarDragEnd = () => {
    if (!isDraggingAvatar) return;
    setIsDraggingAvatar(false);
  };

  const handleAvatarConfirm = () => {
    if (avatarState.image) {
      saveAvatarToServer(avatarState.image, avatarState);
    }
    setIsEditingAvatar(false);
  };

  // compute bounding rect of .home container to center modal inside it
  useEffect(() => {
    if (!isEditingAvatar) return;
    let mounted = true;
    const findAndSet = () => {
      const el =
        document.querySelector('.home') ||
        document.getElementById('home') ||
        document.querySelector('[data-root="home"]') ||
        null;
      if (!mounted) return;
      if (!el) {
        setHomeRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setHomeRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    findAndSet();
    const onResize = () => findAndSet();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    const observer = new MutationObserver(onResize);
    observer.observe(document.body, { attributes: true, childList: true, subtree: true });

    return () => {
      mounted = false;
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
      observer.disconnect();
    };
  }, [isEditingAvatar]);

  // Define Dota2-style ranking system based on score (5 points per question)
  const getRankInfo = (score) => {
    if (score < 20) return {
      name: 'HERALD',
      icon: '🛡️',
      tier: 'I',
      color: '#64748B',
      bgColor: 'linear-gradient(135deg, #1E293B 0%, #334155 100%)',
      borderGradient: 'linear-gradient(45deg, #64748B, #94A3B8)',
      description: 'The Journey Begins',
      flameIntensity: 0.1
    };

    if (score < 200) return {
      name: 'GUARDIAN',
      icon: '⚔️',
      tier: 'II',
      color: '#3B82F6',
      bgColor: 'linear-gradient(135deg, #1E40AF 0%, #3B82F6 100%)',
      borderGradient: 'linear-gradient(45deg, #3B82F6, #60A5FA, #93C5FD)',
      description: 'First Steps',
      flameIntensity: 0.3
    };

    if (score < 600) return {
      name: 'CRUSADER',
      icon: '🔥',
      tier: 'III',
      color: '#10B981',
      bgColor: 'linear-gradient(135deg, #047857 0%, #10B981 100%)',
      borderGradient: 'linear-gradient(45deg, #10B981, #34D399, #6EE7B7)',
      description: 'Path of Valor',
      flameIntensity: 0.5
    };

    if (score < 1400) return {
      name: 'ARCHON',
      icon: '⚡',
      tier: 'IV',
      color: '#F59E0B',
      bgColor: 'linear-gradient(135deg, #D97706 0%, #F59E0B 100%)',
      borderGradient: 'linear-gradient(45deg, #F59E0B, #FBBF24, #FDE68A)',
      description: 'Arcane Mastery',
      flameIntensity: 0.7
    };

    if (score < 3000) return {
      name: 'LEGEND',
      icon: '🌟',
      tier: 'V',
      color: '#EF4444',
      bgColor: 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)',
      borderGradient: 'linear-gradient(45deg, #EF4444, #F87171, #FCA5A5)',
      description: 'Legendary Status',
      flameIntensity: 0.8
    };

    if (score < 6000) return {
      name: 'ANCIENT',
      icon: '🐉',
      tier: 'VI',
      color: '#8B5CF6',
      bgColor: 'linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%)',
      borderGradient: 'linear-gradient(45deg, #8B5CF6, #A78BFA, #C4B5FD)',
      description: 'Ancient Power',
      flameIntensity: 0.9
    };

    if (score < 12000) return {
      name: 'DIVINE',
      icon: '✨',
      tier: 'VII',
      color: '#EC4899',
      bgColor: 'linear-gradient(135deg, #DB2777 0%, #EC4899 100%)',
      borderGradient: 'linear-gradient(45deg, #EC4899, #F472B6, #F9A8D4)',
      description: 'Divine Essence',
      flameIntensity: 1.0
    };

    return {
      name: 'IMMORTAL',
      icon: '👑',
      tier: 'VIII',
      color: '#F97316',
      bgColor: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)',
      borderGradient: 'linear-gradient(45deg, #F97316, #FB923C, #FDBA74, #FED7AA)',
      description: 'Immortal Legend',
      flameIntensity: 1.2
    };
  };

  const rankInfo = getRankInfo(score);

  if (loading) {
    return (
      <div className="user-rank-display loading">
        <div className="rank-loading-spinner"></div>
        <span>Loading...</span>
      </div>
    );
  }

  const nextRankPoints = Math.max(0, getNextRankThreshold(score) - score);
  const nextRankName = score >= 12000 ? 'MAX' : getRankInfo(getNextRankThreshold(score)).name;
  const currentRankMin = score === 0 ? 0 : (score < 20 ? 0 : score < 200 ? 20 : score < 600 ? 200 : score < 1400 ? 600 : score < 3000 ? 1400 : score < 6000 ? 3000 : score < 12000 ? 6000 : 12000);
  const progressPercentage = score >= 12000 ? 100 : ((score - currentRankMin) / (getNextRankThreshold(score) - currentRankMin)) * 100;
  const initialColors = !avatarState.image ? getInitialAvatarColors(displayUsername || '') : null;

  return (
    <div className={`user-rank-display ${score >= 12000 ? 'legendary' : ''} ${score >= 6000 ? 'divine' : ''}`}>
      <div className="rank-header">
        <div className="urd-avatar-and-user">
          <button
            type="button"
            className="urd-avatar-shell"
            onClick={handleAvatarOpen}
            aria-label="Edit avatar"
          >
            <div
              className={`urd-avatar-circle ${!avatarState.image ? 'urd-avatar-circle--empty' : ''}`}
              style={
                !avatarState.image && initialColors
                  ? {
                      background: initialColors.bg,
                      borderColor: initialColors.border,
                    }
                  : undefined
              }
            >
              {avatarState.image ? (
                <img
                  src={avatarState.image}
                  alt={displayUsername}
                  className="urd-avatar-image"
                  style={{
                    transform: `translate(calc(-50% + ${(avatarState.offsetX * (30 / 150)).toFixed(2)}px), calc(-50% + ${(avatarState.offsetY * (30 / 150)).toFixed(2)}px)) scale(${avatarState.scale})`,
                  }}
                />
              ) : (
                <span
                  className="urd-avatar-initial"
                  style={{
                    color: initialColors ? initialColors.text : undefined,
                    background: initialColors ? 'none' : undefined,
                    WebkitBackgroundClip: initialColors ? 'initial' : undefined,
                    backgroundClip: initialColors ? 'initial' : undefined,
                  }}
                >
                  {(displayUsername && displayUsername[0] || '?').toUpperCase()}
                </span>
              )}
            </div>
          </button>

          <div className="user-info">
            <div className="username">
              <span>{displayUsername}</span>
              {isTeacherUser ? <span className="urd-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
            </div>
            <div className="rank-tier">
              <span className="rank-name-text">{rankInfo.name}</span>
              <span className="rank-number-badge">{rankInfo.tier}</span>
            </div>
          </div>
        </div>

        <div className="rank-icon-container">
          <span className="rank-icon" role="img" aria-label={rankInfo.name}>
            {rankInfo.icon}
          </span>
          <div className="rank-glow"></div>
          {/* Fantasy sparkles for divine ranks */}
          {(score >= 6000) && (
            <>
              <div className="fantasy-sparkle sparkle-1">✦</div>
              <div className="fantasy-sparkle sparkle-2">✧</div>
              <div className="fantasy-sparkle sparkle-3">✨</div>
            </>
          )}
        </div>

        <div className="rank-score-display">
          <span className="score-label">SCORE</span>
          <span className="score-value">{score}</span>
        </div>
      </div>

      <input
        ref={avatarFileInputRef}
        type="file"
        accept="image/*"
        className="urd-avatar-file-input"
        onChange={handleAvatarFileChange}
      />

      {isEditingAvatar &&
        createPortal(
          <div
            className="urd-avatar-edit-modal-backdrop"
            onMouseMove={handleAvatarDragMove}
            onMouseUp={handleAvatarDragEnd}
            onMouseLeave={handleAvatarDragEnd}
            onTouchMove={handleAvatarDragMove}
            onTouchEnd={handleAvatarDragEnd}
            style={
              homeRect
                ? {
                    position: 'fixed',
                    top: `${homeRect.top}px`,
                    left: `${homeRect.left}px`,
                    width: `${homeRect.width}px`,
                    height: `${homeRect.height}px`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0',
                    boxSizing: 'border-box',
                  }
                : { position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }
            }
          >
            <div className="urd-avatar-edit-modal" role="dialog" aria-modal="true">
              <div className="urd-avatar-edit-header">
                <span className="urd-avatar-edit-title">Edit profile image</span>
                <button
                  type="button"
                  className="urd-avatar-button urd-avatar-button--ghost"
                  onClick={() => setIsEditingAvatar(false)}
                >
                  Close
                </button>
              </div>

              <div className="urd-avatar-edit-preview">
                <div
                  className="urd-avatar-edit-circle"
                  onMouseDown={handleAvatarDragStart}
                  onTouchStart={handleAvatarDragStart}
                >
                  {avatarState.image && (
                    <img
                      src={avatarState.image}
                      alt={displayUsername}
                      className="urd-avatar-edit-image"
                      style={{
                        transform: `translate(calc(-50% + ${avatarState.offsetX}px), calc(-50% + ${avatarState.offsetY}px)) scale(${avatarState.scale})`,
                      }}
                    />
                  )}
                </div>
              </div>

              <div className="urd-avatar-edit-controls-top">
                <span className="urd-avatar-edit-label">Zoom</span>
                <input
                  type="range"
                min="0.5"
                max="1.5"
                step="0.01"
                  value={avatarState.scale}
                  onChange={handleAvatarZoomChange}
                  className="urd-avatar-edit-slider"
                />
              </div>

              <div className="urd-avatar-edit-controls-bottom">
                <button
                  type="button"
                  className="urd-avatar-button"
                  onClick={() => avatarFileInputRef.current && avatarFileInputRef.current.click()}
                >
                  New image
                </button>
                <button
                  type="button"
                  className="urd-avatar-button urd-avatar-button--primary"
                  onClick={handleAvatarConfirm}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="urd-avatar-button urd-avatar-button--danger"
                  onClick={handleAvatarClear}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {nextRankPoints > 0 && (
        <div className="rank-progress-section">
          <div className="progress-header">
            <span className="progress-label">Next: {nextRankName}</span>
            <span className="progress-count">{nextRankPoints} pts</span>
          </div>
          <div className="rank-progress-bar">
            <div
              className="rank-progress-fill"
              style={{
                width: `${Math.max(0, Math.min(100, progressPercentage))}%`,
                background: `linear-gradient(90deg, ${rankInfo.color}90, ${rankInfo.color})`
              }}
            ></div>
            <div className="progress-shine"></div>
          </div>
        </div>
      )}

      {score >= 12000 && (
        <div className="max-rank-indicator">
          <span className="max-star">⭐</span>
          <span className="max-text">MAX RANK</span>
          <span className="max-star">⭐</span>
        </div>
      )}
    </div>
  );
};

// Helper function to calculate next rank threshold (5 points per question system)
const getNextRankThreshold = (currentScore) => {
  if (currentScore < 1) return 20; // HERALD threshold
  if (currentScore < 20) return 20; // HERALD threshold
  if (currentScore < 200) return 200; // GUARDIAN threshold
  if (currentScore < 600) return 600; // CRUSADER threshold
  if (currentScore < 1400) return 1400; // ARCHON threshold
  if (currentScore < 3000) return 3000; // LEGEND threshold
  if (currentScore < 6000) return 6000; // ANCIENT threshold
  if (currentScore < 12000) return 12000; // DIVINE threshold
  return currentScore + 4000; // For IMMORTAL and beyond (no max rank)
};

export default UserRankDisplay;
