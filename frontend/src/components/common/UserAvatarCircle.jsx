// frontend/src/components/common/UserAvatarCircle.jsx

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { API_BASE_URL } from '../../constants/api.constants';
import { STORAGE_KEYS } from '../../constants/storage.constants';
import './UserAvatarCircle.css';

const PREVIEW_SIZE = 220; // px, matches crop logic (150px) scaled up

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

const getAvatarColors = (name) => {
  if (!name) return AVATAR_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const idx = hash % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[idx];
};

const UserAvatarCircle = ({
  username,
  size = 32,
  className = '',
  onPreviewOpen,
  onPreviewClose,
}) => {
  const [state, setState] = useState({
    image: null,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const [previewOpen, setPreviewOpen] = useState(false);
  const objectUrlRef = useRef(null);

  useEffect(() => {
    if (!username) return undefined;

    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/users/${encodeURIComponent(username)}/avatar`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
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

        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        objectUrlRef.current = url;

        const headerScale = parseFloat(res.headers.get('x-avatar-scale') || '1') || 1;
        const headerOffsetX = parseFloat(res.headers.get('x-avatar-offset-x') || '0') || 0;
        const headerOffsetY = parseFloat(res.headers.get('x-avatar-offset-y') || '0') || 0;

        setState({
          image: url,
          scale: headerScale,
          offsetX: headerOffsetX,
          offsetY: headerOffsetY,
        });
      } catch {
        // ignore avatar loading errors and keep fallback initials
      }
    };

    load();

    return () => {
      cancelled = true;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [username]);

  const initial = (username && username[0]) ? username[0].toUpperCase() : '?';
  const factor = size / 150; // match main editor circle size
  const previewFactor = PREVIEW_SIZE / 150;
  const colors = getAvatarColors(username || '');
  const isPreviewEnabled = Boolean(state.image);

  const openPreview = () => {
    if (!isPreviewEnabled) return;
    if (onPreviewOpen) {
      onPreviewOpen();
    }
    setPreviewOpen(true);
  };

  return (
    <>
      <div
        className={`urd-avatar-circle ${!state.image ? 'urd-avatar-circle--empty' : ''} ${isPreviewEnabled ? 'urd-avatar-circle--clickable' : ''} ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          ...(state.image
            ? null
            : {
                background: colors.bg,
                borderColor: colors.border,
              }),
        }}
        role={isPreviewEnabled ? 'button' : undefined}
        tabIndex={isPreviewEnabled ? 0 : undefined}
        aria-label={isPreviewEnabled ? `${username} avatar preview` : `${username} avatar`}
        onClick={(e) => {
          if (!isPreviewEnabled) return;
          e.stopPropagation();
          openPreview();
        }}
        onKeyDown={(e) => {
          if (!isPreviewEnabled) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            openPreview();
          }
        }}
      >
        {state.image ? (
          <img
            src={state.image}
            alt={username}
            className="urd-avatar-image"
            style={{
              transform: `translate(calc(-50% + ${(state.offsetX * factor).toFixed(2)}px), calc(-50% + ${(state.offsetY * factor).toFixed(2)}px)) scale(${state.scale})`,
            }}
          />
        ) : (
          <span
            className="urd-avatar-initial"
            style={{
              color: colors.text,
              background: 'none',
              WebkitBackgroundClip: 'initial',
              backgroundClip: 'initial',
              fontSize: `${Math.max(11, Math.min(26, size * 0.45))}px`,
              textShadow: '0 1px 2px rgba(15,23,42,0.85)',
            }}
          >
            {initial}
          </span>
        )}
      </div>

      {previewOpen && state.image && createPortal(
        <div
          className="urd-avatar-preview-backdrop"
          onClick={() => {
            setPreviewOpen(false);
            if (onPreviewClose) {
              onPreviewClose();
            }
          }}
        >
          <div
            className="urd-avatar-preview"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="urd-avatar-preview-circle"
              style={{ width: `${PREVIEW_SIZE}px`, height: `${PREVIEW_SIZE}px` }}
            >
              <img
                src={state.image}
                alt={username}
                className="urd-avatar-preview-image"
                style={{
                  transform: `translate(calc(-50% + ${(state.offsetX * previewFactor).toFixed(2)}px), calc(-50% + ${(state.offsetY * previewFactor).toFixed(2)}px)) scale(${state.scale})`,
                }}
              />
            </div>
            <button
              type="button"
              className="urd-avatar-preview-close"
              onClick={() => {
                setPreviewOpen(false);
                if (onPreviewClose) {
                  onPreviewClose();
                }
              }}
              aria-label="Close avatar preview"
            >
              x
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default UserAvatarCircle;
