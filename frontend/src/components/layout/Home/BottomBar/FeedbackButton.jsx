// frontend/src/components/layout/Home/BottomBar/FeedbackButton.jsx

import React from "react";
import feedbackIcon from "../../../../assets/static/appUI/feedback.png";

const FeedbackButton = ({ onClick }) => (
  <div
    className="bottom-icon bottom-icon-feedback"
    role="button"
    tabIndex={0}
    onClick={onClick}
    onKeyDown={(e) => {
      if (e.key === "Enter" || e.key === " ") onClick();
    }}
  >
    <img src={feedbackIcon} alt="Feedback" className="bottom-icon-img" />
    <span className="hover-text">Feedback</span>
  </div>
);

export default FeedbackButton;

