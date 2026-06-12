// frontend/src/components/layout/Home/Header/HomeAccountMenu.jsx

import React, { useEffect, useRef, useState } from 'react';
import { getInitialAvatarColors } from './homeAvatarColors';

const HomeAccountMenu = ({ username = 'User', onProfile, onLogout }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const displayName = username || 'User';
  const initial = (displayName[0] || '?').toUpperCase();
  const colors = getInitialAvatarColors(displayName);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleProfile = () => {
    setOpen(false);
    onProfile?.();
  };

  const handleLogout = () => {
    setOpen(false);
    onLogout?.();
  };

  return (
    <div className="home-header-menu home-account-menu" ref={rootRef}>
      <button
        type="button"
        className="home-account-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        data-tour="account-menu"
      >
        <span
          className="home-account-avatar"
          style={{
            background: colors.bg,
            borderColor: colors.border,
            color: colors.text,
          }}
          aria-hidden="true"
        >
          {initial}
        </span>
        <span className="home-account-name">{displayName}</span>
        <span className="home-account-chevron" aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>

      {open ? (
        <div className="home-menu-dropdown" role="menu">
          <button
            type="button"
            className="home-menu-item home-account-menu-item--profile"
            role="menuitem"
            onClick={handleProfile}
            data-tour="account-profile"
          >
            <span className="home-menu-item-icon" aria-hidden="true">👤</span>
            <span>Profile</span>
          </button>
          <button
            type="button"
            className="home-menu-item home-account-menu-item--logout"
            role="menuitem"
            onClick={handleLogout}
            data-tour="account-logout"
          >
            <span className="home-menu-item-icon" aria-hidden="true">⎋</span>
            <span>Log out</span>
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default HomeAccountMenu;
