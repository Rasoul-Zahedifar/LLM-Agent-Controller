// frontend/src/components/common/RatingPopup.jsx

import React, { useState } from 'react';
import "./style/RatingPopup.css";

const RatingPopup = ({ isOpen, onClose, onSubmit }) => {
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [feedback, setFeedback] = useState('');

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (rating > 0) {
      onSubmit({ rating, feedback });
      // Reset state
      setRating(0);
      setHoveredRating(0);
      setFeedback('');
      onClose();
    }
  };

  const handleSkip = () => {
    setRating(0);
    setHoveredRating(0);
    setFeedback('');
    onClose();
  };

  return (
    <div className="rating-popup-overlay">
      <div className="rating-popup-modal">
        <button className="rating-popup-close" onClick={handleSkip}>
          ×
        </button>
        
        <div className="rating-popup-content">
          <h2 className="rating-popup-title">How was your experience?</h2>
          <p className="rating-popup-subtitle">
            Please rate your experience with the Controller
          </p>

          <div className="rating-stars-container">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                className={`rating-star ${
                  star <= (hoveredRating || rating) ? 'active' : ''
                }`}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoveredRating(star)}
                onMouseLeave={() => setHoveredRating(0)}
                aria-label={`Rate ${star} stars`}
              >
                ★
              </button>
            ))}
          </div>

          {rating > 0 && (
            <div className="rating-feedback-section">
              <textarea
                className="rating-feedback-textarea"
                placeholder="Tell us more about your experience (optional)"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                rows={4}
              />
            </div>
          )}

          <div className="rating-popup-actions">
            <button className="rating-btn rating-btn-skip" onClick={handleSkip}>
              Skip
            </button>
            <button
              className="rating-btn rating-btn-submit"
              onClick={handleSubmit}
              disabled={rating === 0}
            >
              Submit Rating
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RatingPopup;

