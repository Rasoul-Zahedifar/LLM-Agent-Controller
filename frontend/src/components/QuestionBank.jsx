// frontend/src/components/QuestionBank.jsx

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';

const QuestionBank = () => {
  const { slug } = useParams();
  const [questions, setQuestions] = useState([]);

  useEffect(() => {
    // Simulate loading questions (replace with actual fetch if needed)
    setQuestions([
      { id: 1, text: 'What is the primary purpose of Ackermann’s formula?', answer: 'To design full-state feedback controllers.' },
      { id: 2, text: 'Explain the step response in control systems.', answer: 'It analyzes time-domain behavior under step input.' },
      // Add more questions as needed
    ]);
  }, []);

  return (
    <div className="section-wrapper">
      <header className="section-header">
        <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
        <h1>Question Bank for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
        <p>Browse and practice questions related to the course.</p>
      </header>
      <section className="question-list">
        {questions.map((q) => (
          <div key={q.id} className="question-card">
            <h3>Question {q.id}</h3>
            <p>{q.text}</p>
            <details>
              <summary>View Answer</summary>
              <p>{q.answer}</p>
            </details>
          </div>
        ))}
        {questions.length === 0 && <p className="loading">Loading questions...</p>}
      </section>
    </div>
  );
};

export default QuestionBank;