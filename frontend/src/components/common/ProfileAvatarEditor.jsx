// frontend/src/components/common/ProfileAvatarEditor.jsx

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { API_BASE_URL, ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE, STORAGE_KEYS } from '../../constants/constants';
import './ProfileAvatarEditor.css';

const ProfileAvatarEditor = ({ username = 'User', size = 96 }) => {
  const [avatarState, setAvatarState] = useState({
    image: null,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const [editorState, setEditorState] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const objectUrlRef = useRef(null);
  const dragStartRef = useRef(null);
  const editCircleRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (!token) return undefined;

    let cancelled = false;

    const loadAvatar = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/user/avatar`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || res.status === 204) return;

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }

        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = url;

        setAvatarState({
          image: url,
          scale: parseFloat(res.headers.get('x-avatar-scale') || '1') || 1,
          offsetX: parseFloat(res.headers.get('x-avatar-offset-x') || '0') || 0,
          offsetY: parseFloat(res.headers.get('x-avatar-offset-y') || '0') || 0,
        });
      } catch (err) {
        console.error('Failed to load avatar', err);
      }
    };

    loadAvatar();

    return () => {
      cancelled = true;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const saveAvatarToServer = async (imageSource, cropState) => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (!token) return;

    if (!imageSource) {
      await fetch(`${API_BASE_URL}/api/user/avatar`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      return;
    }

    const blob = await (await fetch(imageSource)).blob();
    if (blob.size > MAX_IMAGE_SIZE || (ALLOWED_IMAGE_TYPES.length && !ALLOWED_IMAGE_TYPES.includes(blob.type))) {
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
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE_SIZE || (ALLOWED_IMAGE_TYPES.length && !ALLOWED_IMAGE_TYPES.includes(file.type))) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setEditorState({ image: reader.result, scale: 1, offsetX: 0, offsetY: 0 });
      setIsEditing(true);
    };
    reader.readAsDataURL(file);
  };

  const handleRemove = async () => {
    await saveAvatarToServer(null);
    setAvatarState({ image: null, scale: 1, offsetX: 0, offsetY: 0 });
    setEditorState(null);
    setIsEditing(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDragStart = (event) => {
    if (!editorState?.image) return;
    event.preventDefault();
    const point = event.touches ? event.touches[0] : event;
    dragStartRef.current = {
      x: point.clientX,
      y: point.clientY,
      offsetX: editorState.offsetX,
      offsetY: editorState.offsetY,
    };
    setIsDragging(true);
  };

  const handleDragMove = (event) => {
    if (!isDragging || !dragStartRef.current) return;
    event.preventDefault();
    const point = event.touches ? event.touches[0] : event;
    const dx = point.clientX - dragStartRef.current.x;
    const dy = point.clientY - dragStartRef.current.y;
    // Store the pan as a percentage of the editor circle's own size (not raw
    // pixels) so the same value reproduces the same relative crop at any avatar
    // size elsewhere — translate(N%) resolves against the image's own box.
    const circleSize = editCircleRef.current?.offsetWidth || 200;
    setEditorState((prev) => ({
      ...prev,
      offsetX: dragStartRef.current.offsetX + (dx / circleSize) * 100,
      offsetY: dragStartRef.current.offsetY + (dy / circleSize) * 100,
    }));
  };

  const handleDragEnd = () => setIsDragging(false);

  const reloadAvatar = async () => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (!token) return;

    const res = await fetch(`${API_BASE_URL}/api/user/avatar`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok || res.status === 204) {
      setAvatarState({ image: null, scale: 1, offsetX: 0, offsetY: 0 });
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = url;

    setAvatarState({
      image: url,
      scale: parseFloat(res.headers.get('x-avatar-scale') || '1') || 1,
      offsetX: parseFloat(res.headers.get('x-avatar-offset-x') || '0') || 0,
      offsetY: parseFloat(res.headers.get('x-avatar-offset-y') || '0') || 0,
    });
  };

  const handleConfirm = async () => {
    if (editorState?.image) {
      await saveAvatarToServer(editorState.image, editorState);
      await reloadAvatar();
    }
    setEditorState(null);
    setIsEditing(false);
  };

  const initial = (username?.[0] || '?').toUpperCase();

  return (
    <div className="profile-avatar-editor">
      <button
        type="button"
        className="profile-avatar-preview-btn"
        onClick={() => {
          if (!avatarState.image) {
            fileInputRef.current?.click();
          } else {
            setEditorState({ ...avatarState });
            setIsEditing(true);
          }
        }}
        aria-label="Edit profile photo"
      >
        <div
          className={`profile-avatar-circle ${!avatarState.image ? 'profile-avatar-circle--empty' : ''}`}
          style={{ width: size, height: size }}
        >
          {avatarState.image ? (
            <img
              src={avatarState.image}
              alt={username}
              className="profile-avatar-image"
              style={{
                transform: `translate(calc(-50% + ${avatarState.offsetX.toFixed(2)}%), calc(-50% + ${avatarState.offsetY.toFixed(2)}%)) scale(${avatarState.scale})`,
                position: 'absolute',
                top: '50%',
                left: '50%',
              }}
            />
          ) : (
            <span className="profile-avatar-initial">{initial}</span>
          )}
        </div>
      </button>

      <div className="profile-avatar-actions">
        <button type="button" className="profile-avatar-btn" onClick={() => fileInputRef.current?.click()}>
          Upload photo
        </button>
        {avatarState.image ? (
          <button type="button" className="profile-avatar-btn profile-avatar-btn--danger" onClick={handleRemove}>
            Remove
          </button>
        ) : null}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="profile-avatar-file-input"
        onChange={handleFileChange}
      />

      {isEditing && createPortal(
        <div
          className="profile-avatar-modal-backdrop"
          onMouseMove={handleDragMove}
          onMouseUp={handleDragEnd}
          onMouseLeave={handleDragEnd}
          onTouchMove={handleDragMove}
          onTouchEnd={handleDragEnd}
        >
          <div className="profile-avatar-modal" role="dialog" aria-modal="true">
            <h3>Edit profile photo</h3>
            <div
              className="profile-avatar-edit-circle"
              ref={editCircleRef}
              onMouseDown={handleDragStart}
              onTouchStart={handleDragStart}
            >
              {editorState?.image ? (
                <img
                  src={editorState.image}
                  alt={username}
                  className="profile-avatar-edit-image"
                  style={{
                    transform: `translate(calc(-50% + ${editorState.offsetX.toFixed(2)}%), calc(-50% + ${editorState.offsetY.toFixed(2)}%)) scale(${editorState.scale})`,
                  }}
                />
              ) : null}
            </div>
            <input
              type="range"
              min="0.5"
              max="1.5"
              step="0.05"
              value={editorState?.scale ?? 1}
              onChange={(e) => setEditorState((prev) => ({ ...prev, scale: Number(e.target.value) }))}
              className="profile-avatar-zoom"
            />
            <div className="profile-avatar-modal-actions">
              <button type="button" className="profile-avatar-btn" onClick={() => setIsEditing(false)}>
                Cancel
              </button>
              <button type="button" className="profile-avatar-btn profile-avatar-btn--primary" onClick={handleConfirm}>
                Save
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default ProfileAvatarEditor;
