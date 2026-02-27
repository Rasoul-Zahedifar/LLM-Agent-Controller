import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styles from "./style/JourneyModel.module.css";

const JourneyModal = ({ onSkip, onStart }) => {
  const modalRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        onSkip();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onSkip]);

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div className={styles.journey_overlay}>
      <div className={styles.journey_modal} ref={modalRef}>
        <div className={styles.journey_subtitle}>Delta {"\u2022"} Guided Learning</div>

        <h2 className={styles.journey_title}>Ready For A Delicious Learning Journey?</h2>

        <p className={styles.journey_text}>
          Explore Control Systems the smart way: videos, quizzes, flashcards, and a personalized
          LLM Agent whenever you{"\u2019"}re stuck. Click below to begin your guided path.
        </p>

        <div className={styles.journey_buttons}>
          <button className={styles.journey_btn_secondary} onClick={onSkip}>
            Maybe later
          </button>

          <button className={styles.journey_btn_primary} onClick={onStart}>
            Begin the Journey {"\uD83D\uDE80"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default JourneyModal;
