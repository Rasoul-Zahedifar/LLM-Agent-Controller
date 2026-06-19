// frontend/src/components/common/UserAvatarThumb.jsx

import React, { useEffect, useRef, useState } from 'react';
import { API_BASE_URL, STORAGE_KEYS } from '../../constants/constants';
import { getInitialAvatarColors } from '../../utils/avatarColors';
import './UserAvatarThumb.css';

const UserAvatarThumb = ({ username = 'User', size = 28, className = '' }) => {
  const displayName = username || 'User';
  const initial = (displayName[0] || '?').toUpperCase();
  const colors = getInitialAvatarColors(displayName);
  const [avatarState, setAvatarState] = useState(null);
  const objectUrlRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (!token) {
      setAvatarState(null);
      return undefined;
    }

    let cancelled = false;

    const loadAvatar = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/user/avatar`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok || res.status === 204) {
          if (!cancelled) setAvatarState(null);
          return;
        }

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
      } catch {
        if (!cancelled) setAvatarState(null);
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
  }, [displayName]);

  const scaleFactor = size / 150;
  const rootClass = [
    'user-avatar-thumb',
    avatarState?.image ? 'user-avatar-thumb--photo' : 'user-avatar-thumb--initial',
    className,
  ].filter(Boolean).join(' ');

  if (avatarState?.image) {
    return (
      <span
        className={rootClass}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <img
          src={avatarState.image}
          alt=""
          className="user-avatar-thumb__image"
          style={{
            transform: `translate(calc(-50% + ${(avatarState.offsetX * scaleFactor).toFixed(2)}px), calc(-50% + ${(avatarState.offsetY * scaleFactor).toFixed(2)}px)) scale(${avatarState.scale})`,
          }}
        />
      </span>
    );
  }

  const fontSize = Math.max(11, Math.round(size * 0.46));

  return (
    <span
      className={rootClass}
      style={{
        width: size,
        height: size,
        background: colors.bg,
        borderColor: colors.border,
        color: colors.text,
        fontSize,
      }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
};

export default UserAvatarThumb;
