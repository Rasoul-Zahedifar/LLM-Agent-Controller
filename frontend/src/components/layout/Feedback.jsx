// frontend/src/components/layout/Feedback.jsx

import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';

const Feedback = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState(null); // To show success/error messages
  const [isSubmitting, setIsSubmitting] = useState(false);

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

    try {
      const response = await fetch('http://localhost:8000/api/feedback', { // Assuming FastAPI runs on port 8000
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, email, message }),
      });

      if (response.ok) {
        setStatus({ type: 'success', message: 'Feedback sent successfully!' });
        form.reset(); // Clear the form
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