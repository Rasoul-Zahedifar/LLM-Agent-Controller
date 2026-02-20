// frontend/src/components/layout/Home/BottomBar/BottomBar.jsx

import React from "react";
import HelpButton from "./HelpButton";
import SearchMenu from "./SearchMenu";
import FeedbackButton from "./FeedbackButton";

const BottomBar = ({ startHelp, search, onFeedback }) => {
  return (
    <div className="bottom-icons-bar">
      <HelpButton onClick={startHelp} />
      <SearchMenu {...search} />
      <FeedbackButton onClick={onFeedback} />
    </div>
  );
};

export default BottomBar;
