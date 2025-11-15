// frontend/src/components/layout/Home/JourneyModal.jsx
import "./JourneyModel.css";

const JourneyModal = ({ onSkip, onStart }) => {
    return (
      <div className="journey-overlay">
        <div className="journey-modal">
          <div className="journey-subtitle">Delta • Guided Learning</div>

          <h2 className="journey-title">Ready For A Delicious Learning Journey?</h2>

          <p className="journey-text">
            Explore Control Systems the smart way: videos, quizzes, flashcards, and a
            personalized LLM Agent whenever you’re stuck. Click below to begin your guided path.
          </p>

          <div className="journey-buttons">
            <button className="journey-btn-secondary" onClick={onSkip}>
              Maybe later
            </button>

            <button className="journey-btn-primary" onClick={onStart}>
              Begin the Journey 🚀
            </button>
          </div>
        </div>
      </div>

    );
  };
  
  export default JourneyModal;
  