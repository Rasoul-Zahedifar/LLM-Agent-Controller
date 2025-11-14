// frontend/src/components/layout/Home/JourneyModal.jsx

const JourneyModal = ({ onSkip, onStart }) => {
    return (
      <div className="journey-overlay">
        <div className="journey-modal">
          <h2>Ready For A Delicious Learning Journey?</h2>
          <p>
            Explore Control Systems the smart way: videos, quizzes, flashcards,
            and a personalized LLM Agent.
          </p>
  
          <div className="journey-buttons">
            <button onClick={onSkip}>Maybe later</button>
            <button onClick={onStart}>Begin the Journey 🚀</button>
          </div>
        </div>
      </div>
    );
  };
  
  export default JourneyModal;
  