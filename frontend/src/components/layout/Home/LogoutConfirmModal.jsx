import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styles from "./style/LogoutConfirmModal.module.css";

const LogoutConfirmModal = ({ isOpen, onCancel, onConfirm }) => {
  const modalRef = useRef(null);
  const cancelButtonRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onCancel();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    cancelButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onCancel]);

  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className={styles.logoutOverlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        ref={modalRef}
        className={styles.logoutModal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-confirm-title"
        aria-describedby="logout-confirm-text"
      >
        <div className={styles.logoutBadge}>Session</div>
        <h3 id="logout-confirm-title" className={styles.logoutTitle}>
          Log out of your account?
        </h3>
        <p id="logout-confirm-text" className={styles.logoutText}>
          You can sign in again anytime. Are you sure you want to continue?
        </p>
        <div className={styles.logoutActions}>
          <button
            ref={cancelButtonRef}
            type="button"
            className={styles.logoutCancel}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.logoutConfirm}
            onClick={onConfirm}
          >
            Log out
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default LogoutConfirmModal;
