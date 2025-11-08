// frontend/src/components/layout/Feedback.jsx

import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';

const Feedback = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null); // For image preview

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && ['image/png', 'image/jpeg', 'image/gif'].includes(selectedFile.type)) {
      if (selectedFile.size <= 5 * 1024 * 1024) {
        setFile(selectedFile);
        setPreview(URL.createObjectURL(selectedFile)); // Create preview URL
        setStatus(null);
      } else {
        setStatus({ type: 'error', message: 'Image size must be less than 5MB.' });
      }
    } else {
      setStatus({ type: 'error', message: 'Please select a valid image (PNG, JPEG, or GIF).' });
    }
  };

  const handleRemoveImage = () => {
    setFile(null);
    setPreview(null); // Clear preview
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const form = e.currentTarget;
    const data = new FormData(form);

    const name = (data.get('name') || '').toString().trim();
    const email = (data.get('email') || '').toString().trim();
    const message = (data.get('message') || '').toString().trim();

    if (!name || !email || !message) {
      setStatus({ type: 'error', message: 'Please fill in all required fields.' });
      return;
    }

    setIsSubmitting(true);

    const formData = new FormData();
    formData.append('name', name);
    formData.append('email', email);
    formData.append('message', message);
    if (file) {
      formData.append('image', file);
    }

    // Add Authorization header if token exists
    const token = localStorage.getItem('token');
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch('http://localhost:8000/api/feedback', {
        method: 'POST',
        headers: headers,
        body: formData,
      });

      if (response.ok) {
        setStatus({ type: 'success', message: 'Feedback sent successfully!' });
        form.reset();
        setFile(null);
        setPreview(null);
        setTimeout(() => navigate('/'), 2000);
      } else {
        const errorData = await response.json();
        setStatus({ type: 'error', message: errorData.detail || 'Error sending feedback.' });
      }
    } catch (error) {
      setStatus({ type: 'error', message: 'An error occurred. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="feedback-page">
      <header className="section-header">
        <Link to="/" className="section-back-link">← Back to Home</Link>
      </header>

      {status && (
        <div className={`status-message ${status.type}`}>
          {status.message}
        </div>
      )}

      <form className="feedback-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="name" className="form-label">
            Name *
          </label>
          <input
            id="name"
            name="name"
            type="text"
            className="form-input"
            placeholder="Your Name"
            required
            autoComplete="name"
            maxLength={100}
          />
        </div>

        <div className="form-group">
          <label htmlFor="email" className="form-label">
            Email *
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="form-input"
            placeholder="Your Email"
            required
            autoComplete="email"
          />
        </div>

        <div className="form-group">
          <label htmlFor="message" className="form-label">
            Message *
          </label>
          <textarea
            id="message"
            name="message"
            className="form-textarea"
            placeholder="Your Message"
            rows={5}
            required
            maxLength={1000}
          />
        </div>

        <div className="form-group">
          <label htmlFor="image" className="form-label">
            Attach Image (Optional, PNG/JPEG/GIF, max 5MB)
          </label>
          <div className="image-upload-container">
            <input
              id="image"
              name="image"
              type="file"
              accept="image/png,image/jpeg,image/gif"
              className="image-upload-input"
              onChange={handleFileChange}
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
                  onClick={handleRemoveImage}
                >
                  ×
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Sending...' : 'Send Message'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Feedback;