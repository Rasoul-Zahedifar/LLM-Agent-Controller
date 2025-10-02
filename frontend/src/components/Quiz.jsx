// frontend/src/components/Quiz.jsx

import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';

const Quiz = () => {
  const { slug } = useParams();
  const [score, setScore] = useState(null);
  const [answers, setAnswers] = useState({});

  // Sample quiz questions
  const quizQuestions = [
    {
      id: 1,
      question: 'What does Ackermann’s formula help with?',
      options: ['Designing controllers', 'Analyzing responses', 'Plotting graphs'],
      correct: 0,
    },
    {
      id: 2,
      question: 'What is analyzed in step response?',
      options: ['Frequency domain', 'Time domain', 'Phase domain'],
      correct: 1,
    },
    // Add more
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    let newScore = 0;
    quizQuestions.forEach((q) => {
      if (answers[q.id] === q.correct) newScore++;
    });
    setScore(newScore);
  };

  return (
    <div className="section-wrapper">
      <header className="section-header">
        <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
        <h1>Quiz for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
        <p>Test your knowledge with this interactive quiz.</p>
      </header>
      <form onSubmit={handleSubmit} className="quiz-form">
        {quizQuestions.map((q) => (
          <div key={q.id} className="quiz-question">
            <h3>{q.question}</h3>
            {q.options.map((opt, idx) => (
              <label key={idx}>
                <input
                  type="radio"
                  name={`q${q.id}`}
                  onChange={() => setAnswers({ ...answers, [q.id]: idx })}
                />
                {opt}
              </label>
            ))}
          </div>
        ))}
        <button type="submit" className="quiz-submit">Submit Quiz</button>
      </form>
      {score !== null && <p className="quiz-score">Your score: {score} / {quizQuestions.length}</p>}
    </div>
  );
};

export default Quiz;