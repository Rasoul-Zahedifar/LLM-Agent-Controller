// frontend/src/components/layout/Feedback/Feedback.jsx

import { Link, useNavigate } from "react-router-dom";

import "./style/Feedback.css";

import useFeedbackForm from "./hooks/useFeedbackForm";
import FeedbackStatusMessage from "./FeedbackStatusMessage";
import FeedbackImageUpload from "./FeedbackImageUpload";

const Feedback = () => {
  const navigate = useNavigate();

  const {
    status,
    isSubmitting,
    preview,
    handleFileChange,
    handleRemoveImage,
    handleSubmit,
  } = useFeedbackForm(navigate);

  return (
    <div className="feedback-page">
      <header className="section-header">
        <Link to="/" className="section-back-link">
          ← Back to Home
        </Link>
      </header>

      <FeedbackStatusMessage status={status} />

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

        <FeedbackImageUpload
          preview={preview}
          onFileChange={handleFileChange}
          onRemove={handleRemoveImage}
        />

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Sending..." : "Send Message"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Feedback;
