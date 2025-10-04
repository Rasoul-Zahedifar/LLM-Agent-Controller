// frontend/src/components/layout/Feedback.jsx

import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';

const Feedback = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState(null); // To show success/error messages
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [file, setFile] = useState(null); // To handle image file

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    // Validate file type and size (max 5MB)
    if (selectedFile && ['image/png', 'image/jpeg', 'image/gif'].includes(selectedFile.type)) {
      if (selectedFile.size <= 5 * 1024 * 1024) {
        setFile(selectedFile);
        setStatus(null);
      } else {
        setStatus({ type: 'error', message: 'Image size must be less than 5MB.' });
      }
    } else {
      setStatus({ type: 'error', message: 'Please select a valid image (PNG, JPEG, or GIF).' });
    }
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

    // Create FormData for sending text and file
    const formData = new FormData();
    formData.append('name', name);
    formData.append('email', email);
    formData.append('message', message);
    if (file) {
      formData.append('image', file);
    }

    try {
      const response = await fetch('http://localhost:8000/api/feedback', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        setStatus({ type: 'success', message: 'Feedback sent successfully!' });
        form.reset();
        setFile(null);
        setTimeout(() => navigate('/'), 2000); // Redirect to home after 2 seconds
      } else {
        const errorData = await response.json();
        setStatus({ type: 'error', message: errorData.detail || 'Failed to send feedback.' });
      }
    } catch (error) {
      setStatus({ type: 'error', message: 'An error occurred. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="feedback-page">
      {/* Top back link like QuestionBank */}
      <header className="section-header">
        <Link to="/" className="section-back-link">← Back to Home</Link>
        <h1 className="feedback-title">Share Your Thoughts</h1>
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
          <input
            id="image"
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/gif"
            className="form-input"
            onChange={handleFileChange}
          />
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