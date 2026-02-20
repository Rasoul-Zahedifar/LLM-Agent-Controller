// frontend/src/components/layout/Home/BottomBar/HelpButton.jsx

import React from "react";
import helpIcon from "../../../../assets/static/appUI/help.png";

const HelpButton = ({ onClick }) => (
  <button className="bottom-icon bottom-icon-help" onClick={onClick}>
    <img src={helpIcon} alt="Help" className="bottom-icon-img" />
    <span className="hover-text">Help Tour</span>
  </button>
);

export default HelpButton;
