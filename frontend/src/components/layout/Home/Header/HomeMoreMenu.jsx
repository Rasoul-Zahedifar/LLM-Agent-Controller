// frontend/src/components/layout/Home/Header/HomeMoreMenu.jsx

import React, { useEffect, useRef, useState } from 'react';
import searchIcon from '../../../../assets/static/appUI/icons-search.png';
import feedbackIcon from '../../../../assets/static/appUI/feedback.png';
import helpIcon from '../../../../assets/static/appUI/help.png';

const HomeMoreMenu = ({ onSearch, onFeedback, onHelp }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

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

  const runAndClose = (action) => {
    setOpen(false);
    action?.();
  };

  return (
    <div className="home-header-menu home-more-menu" ref={rootRef}>
      <button
        type="button"
        className="home-more-trigger bottom-icon"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="More options"
        data-tour="more-menu"
      >
        <span className="home-more-glyph" aria-hidden="true">⋯</span>
        <span className="hover-text">More</span>
      </button>

      {open ? (
        <div className="home-menu-dropdown home-more-dropdown" role="menu">
          <button
            type="button"
            className="home-menu-item home-more-menu-item--search"
            role="menuitem"
            onClick={() => runAndClose(onSearch)}
            data-tour="more-search"
          >
            <img src={searchIcon} alt="" className="home-menu-item-img" aria-hidden="true" />
            <span>Course search</span>
          </button>
          <button
            type="button"
            className="home-menu-item home-more-menu-item--feedback"
            role="menuitem"
            onClick={() => runAndClose(onFeedback)}
            data-tour="more-feedback"
          >
            <img src={feedbackIcon} alt="" className="home-menu-item-img" aria-hidden="true" />
            <span>Feedback</span>
          </button>
          <button
            type="button"
            className="home-menu-item home-more-menu-item--help"
            role="menuitem"
            onClick={() => runAndClose(onHelp)}
            data-tour="more-help"
          >
            <img src={helpIcon} alt="" className="home-menu-item-img" aria-hidden="true" />
            <span>Help tour</span>
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default HomeMoreMenu;
