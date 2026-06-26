// frontend/src/components/common/RouteTracker.jsx

import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import RatingPopup from './RatingPopup';
import { API_BASE_URL } from '../../constants/api.constants';
import { ROUTES } from '../../constants/routes.constants';
import { STORAGE_KEYS } from '../../constants/storage.constants';
import { ONE_DAY_IN_MS } from '../../constants/time.constants';

const RouteTracker = () => {
  const location = useLocation();
  const [showRatingPopup, setShowRatingPopup] = useState(false);
  const [previousPath, setPreviousPath] = useState(null);

  useEffect(() => {
    // Check if user is leaving the controller page
    if (previousPath === ROUTES.CONTROLLER && location.pathname === ROUTES.HOME) {
      // Check if we should show the rating popup (not shown in last 24 hours)
      const lastRatingTime = localStorage.getItem(STORAGE_KEYS.LAST_CONTROLLER_RATING);
      const now = Date.now();

      if (!lastRatingTime || (now - parseInt(lastRatingTime)) > ONE_DAY_IN_MS) {
        setShowRatingPopup(true);
      }
    }
    
    setPreviousPath(location.pathname);
  }, [location.pathname, previousPath]);

  const handleRatingSubmit = async (ratingData) => {
    try {
      // Get token from localStorage
      const token = localStorage.getItem(STORAGE_KEYS.TOKEN);

      // Send rating to backend
      await fetch(`${API_BASE_URL}/api/rating`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          rating: ratingData.rating,
          feedback: ratingData.feedback,
          page: 'controller',
          timestamp: new Date().toISOString()
        }),
      });

      // Store timestamp to avoid showing popup too frequently
      localStorage.setItem(STORAGE_KEYS.LAST_CONTROLLER_RATING, Date.now().toString());
    } catch (error) {
      console.error('Failed to submit rating:', error);
    }
  };

  const handleRatingClose = () => {
    setShowRatingPopup(false);
    // Store timestamp even if user skips
    localStorage.setItem(STORAGE_KEYS.LAST_CONTROLLER_RATING, Date.now().toString());
  };

  return (
    <RatingPopup
      isOpen={showRatingPopup}
      onClose={handleRatingClose}
      onSubmit={handleRatingSubmit}
    />
  );
};

export default RouteTracker;

