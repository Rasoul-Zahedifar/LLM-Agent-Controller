// frontend/src/components/layout/Home/Card.jsx
const Card = ({ icon, label, onClick, disabled }) => {
    return (
      <div
        className={`card ${disabled ? "disabled" : ""}`}
        onClick={!disabled ? onClick : undefined}
      >
        <img src={icon} alt={label} className="card-icon" />
        <p className="card-text">{label}</p>
      </div>
    );
  };
  
  export default Card;
  