// frontend/src/components/layout/DeltaLearningPath/components/ControllerDrawer.jsx
import React, { useEffect } from "react";
import Controller from "../../../controller/Controller";
import "./ControllerDrawer.css";

const ControllerDrawer = ({ isOpen, onClose }) => {
  // Close drawer on Escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  // Prevent body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <>
      {/* Overlay */}
      <div
        className={`controller-drawer-overlay ${isOpen ? "active" : ""}`}
        onClick={onClose}
      />

      {/* Drawer */}
      <div className={`controller-drawer ${isOpen ? "open" : ""}`}>
        <div className="controller-drawer-header">
          <h2 className="controller-drawer-title">
            <span className="controller-drawer-icon">🤖</span>
            LLM Agent Controller
          </h2>
          <button
            className="controller-drawer-close"
            onClick={onClose}
            aria-label="Close drawer"
          >
            ✕
          </button>
        </div>
        <div className="controller-drawer-content">
          <Controller drawerMode={true} />
        </div>
      </div>
    </>
  );
};

export default ControllerDrawer;

