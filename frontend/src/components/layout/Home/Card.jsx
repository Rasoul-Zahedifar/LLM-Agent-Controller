// frontend/src/components/layout/Home/Card.jsx
import React from "react";

const Card = ({
  cardClass,
  icon,
  label,
  stage,
  description,
  onClick,
  disabled,
  isActive,
  layoutStyle,
}) => {
  return (
    <button
      type="button"
      className={`home-stage-card card ${cardClass} ${isActive ? "card-active" : ""} ${disabled ? "disabled" : ""}`}
      style={layoutStyle}
      onClick={!disabled ? onClick : undefined}
      disabled={disabled}
      aria-current={isActive ? "true" : "false"}
    >
      <span className="card-stage-badge">{stage}</span>
      <img src={icon} alt={label} className="card-icon" />
      <p className="card-text">{label}</p>
      <p className="card-description">{description}</p>
    </button>
  );
};

export default Card;
