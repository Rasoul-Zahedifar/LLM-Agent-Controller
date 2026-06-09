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
    <div className={styles.journey_overlay} role="dialog" aria-modal="true" aria-labelledby="journey-modal-title">
      <div className={styles.journey_modal} ref={modalRef}>
        <button type="button" className={styles.journey_close} onClick={onSkip} aria-label="Close">
          {"\u00D7"}
        </button>

        <div className={styles.journey_icon} aria-hidden="true">
          {"\uD83D\uDE80"}
        </div>

        <h2 id="journey-modal-title" className={styles.journey_title}>
          Start your guided journey
        </h2>

        <p className={styles.journey_text}>
          Follow a step-by-step path through Control Systems — videos, quizzes, and AI help when you need it.
        </p>

        <div className={styles.journey_buttons}>
          <button type="button" className={styles.journey_btn_secondary} onClick={onSkip}>
            Not now
          </button>
          <button type="button" className={styles.journey_btn_primary} onClick={onStart}>
            Begin journey
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default JourneyModal;
