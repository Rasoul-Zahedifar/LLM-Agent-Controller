// frontend/src/components/layout/Home/Card.jsx
import React from "react";

const Card = ({ cardClass, icon, label, onClick, disabled }) => {
    return (
      <div
        className={`card ${cardClass} ${disabled ? "disabled" : ""}`}
        onClick={!disabled ? onClick : undefined}
      >
        <img src={icon} alt={label} className="card-icon" />
        <p className="card-text">{label}</p>
      </div>
    );
  };
  
  export default Card;
  