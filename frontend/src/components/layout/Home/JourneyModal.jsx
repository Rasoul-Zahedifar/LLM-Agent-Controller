// frontend/src/components/layout/Home/JourneyModal.jsx
import styles from "./style/JourneyModel.module.css";

const JourneyModal = ({ onSkip, onStart }) => {
    return (
      <div className={styles.journey_overlay}>
        <div className={styles.journey_modal}>
          <div className={styles.journey_subtitle}>Delta • Guided Learning</div>

          <h2 className={styles.journey_title}>Ready For A Delicious Learning Journey?</h2>

          <p className={styles.journey_text}>
            Explore Control Systems the smart way: videos, quizzes, flashcards, and a
            personalized LLM Agent whenever you’re stuck. Click below to begin your guided path.
          </p>

          <div className={styles.journey_buttons}>
            <button className={styles.journey_btn_secondary} onClick={onSkip}>
              Maybe later
            </button>

            <button className={styles.journey_btn_primary} onClick={onStart}>
              Begin the Journey 🚀
            </button>
          </div>
        </div>
      </div>

    );
  };
  
  export default JourneyModal;
  