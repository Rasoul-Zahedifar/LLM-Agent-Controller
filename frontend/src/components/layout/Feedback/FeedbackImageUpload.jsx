// frontend/src/components/layout/Feedback/FeedbackImageUpload.jsx

import React from "react";

const FeedbackImageUpload = ({ preview, onFileChange, onRemove }) => {
    return (
      <div className="feedback-form-group">
        <label htmlFor="image" className="feedback-form-label">
          Attach Image (Optional, PNG/JPEG/GIF, max 5MB)
        </label>
  
        <div className="image-upload-container">
          <input
            id="image"
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/gif"
            className="image-upload-input"
            onChange={onFileChange}
          />
          <label htmlFor="image" className="image-upload-placeholder">
            <span>Drag image here or click to select</span>
          </label>
  
          {preview && (
            <div className="image-preview">
              <img src={preview} alt="Preview" />
              <button
                type="button"
                className="remove-image-btn"
                onClick={onRemove}
              >
                ×
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };
  
  export default FeedbackImageUpload;
  