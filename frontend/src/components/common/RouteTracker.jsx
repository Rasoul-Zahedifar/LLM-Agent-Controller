// frontend/src/components/common/RouteTracker.jsx

import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import RatingPopup from './RatingPopup';

const RouteTracker = () => {
  const location = useLocation();
  const [showRatingPopup, setShowRatingPopup] = useState(false);
  const [previousPath, setPreviousPath] = useState(null);

  useEffect(() => {
    // Check if user is leaving the controller page
    if (previousPath === '/controller' && location.pathname !== '/controller') {
      // Check if we should show the rating popup (not shown in last 24 hours)
      const lastRatingTime = localStorage.getItem('lastControllerRating');
      const now = Date.now();
      const oneDayInMs = 24 * 60 * 60 * 1000;

      if (!lastRatingTime || (now - parseInt(lastRatingTime)) > oneDayInMs) {
        setShowRatingPopup(true);
      }
    }
    
    setPreviousPath(location.pathname);
  }, [location.pathname, previousPath]);

  const handleRatingSubmit = async (ratingData) => {
    try {
      // Send rating to backend
      await fetch('http://localhost:8000/api/rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: ratingData.rating,
          feedback: ratingData.feedback,
          page: 'controller',
          timestamp: new Date().toISOString()
        }),
      });

      // Store timestamp to avoid showing popup too frequently
      localStorage.setItem('lastControllerRating', Date.now().toString());
    } catch (error) {
      console.error('Failed to submit rating:', error);
    }
  };

  const handleRatingClose = () => {
    setShowRatingPopup(false);
    // Store timestamp even if user skips
    localStorage.setItem('lastControllerRating', Date.now().toString());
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

