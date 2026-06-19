// frontend/src/components/layout/Home/Header/HomeHeaderToolbar.jsx

import React from 'react';
import NotificationBar from '../../Notifications/NotificationBar';
import SearchMenu from '../BottomBar/SearchMenu';
import HomeAccountMenu from './HomeAccountMenu';
import HomeMoreMenu from './HomeMoreMenu';
import './HomeHeaderToolbar.css';

const HomeHeaderToolbar = ({
  username,
  onProfile,
  onLogout,
  search,
  onFeedback,
  onHelp,
  notificationBarProps = {},
}) => (
  <div className="home-header-right-controls">
    <div className="home-header-action-group">
      <div className="home-header-toolbar">
        <HomeAccountMenu
          username={username}
          onProfile={onProfile}
          onLogout={onLogout}
        />
        <NotificationBar {...notificationBarProps} />
        <HomeMoreMenu
          onSearch={search?.open}
          onFeedback={onFeedback}
          onHelp={onHelp}
        />
        <SearchMenu hideTrigger {...search} />
      </div>
    </div>
  </div>
);

export default HomeHeaderToolbar;
