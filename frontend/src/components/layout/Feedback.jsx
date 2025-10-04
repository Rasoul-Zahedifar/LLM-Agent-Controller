// frontend/src/components/Feedback.jsx

import { Link } from 'react-router-dom';

const Feedback = () => {
  const handleSubmit = (e) => {
    e.preventDefault();

    const form = e.currentTarget;
    const data = new FormData(form);

    const name = (data.get('name') || '').toString().trim();
    const email = (data.get('email') || '').toString().trim();
    const message = (data.get('message') || '').toString().trim();

    // Construct a mailto: link (replace with backend later if desired)
    const to = 'youremail@example.com';
    const subject = `Website Feedback from ${name || 'Anonymous'}`;
    const body =
      `Name: ${name}\n` +
      `Email: ${email}\n\n` +
      `Message:\n${message}`;

    const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;

    window.location.href = mailto;
  };

  return (
    <div className="feedback-page">
      {/* Top back link like QuestionBank */}
      <header className="section-header">
        <Link to="/" className="section-back-link">← Back to Home</Link>
        <h1 className="feedback-title">Share Your Thoughts</h1>
      </header>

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
          <button type="submit" className="btn btn-primary">
            Send Message
          </button>

        </div>
      </form>
    </div>
  );
};

export default Feedback;
