// frontend/src/components/Quiz.jsx

import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';

// --- MathJax helpers (مشابه QuestionBank.jsx) ---
const ensureMathJax = () => {
  if (!window.MathJax && !document.getElementById('mathjax-script')) {
    const script = document.createElement('script');
    script.id = 'mathjax-script';
    script.async = true;
    script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
    document.head.appendChild(script);
  }
};
const typesetMath = () => {
  if (window.MathJax && window.MathJax.typesetPromise) {
    window.MathJax.typesetPromise();
  }
};

const Quiz = () => {
  const { slug } = useParams();
  const [score, setScore] = useState(null);
  const [answers, setAnswers] = useState({});

  // بارگذاری MathJax یکبار
  useEffect(() => {
    ensureMathJax();
  }, []);

  // هر بار داده‌ها تغییر کرد، مجدد typeset کن تا TeX خام نشه
  useEffect(() => {
    typesetMath();
  }, [answers, score]);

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

    // Q3 با HTML+LaTeX، ولی تیتر/فونت مثل h3 یکدست شده
    {
      id: 3,
      questionHtml: `
        <div class="q-title">
          <strong>Problem:</strong> Consider the LTI system
          \\[
            \\dot{x} = Ax + Bu,\\quad u = -Kx,
          \\]
          with
          \\[
            A=\\begin{bmatrix}
            0 & 1 & 0 \\\\[-2pt]
            -2 & -3 & 0 \\\\[-2pt]
            0 & 1 & -4
            \\end{bmatrix},\\quad
            B=\\begin{bmatrix}0\\\\1\\\\1\\end{bmatrix}.
          \\]
          Place the closed-loop poles at \\(\\{-2,\\,-3\\pm2j\\}\\).
          Which feedback gain \\(K=[k_1\\;k_2\\;k_3]\\) is correct?
        </div>
      `,
      options: [
        'K = [7, 6, -5]',
        'K = [8, 6, -5]',
        'K = [7, 5, -5]',
        'K = [7, 6, -3]',
      ],
      correct: 0,
    },

    // Q4 با HTML+LaTeX، تیتر/فونت همسان
    {
      id: 4,
      questionHtml: `
        <div class="q-title">
          <strong>Problem:</strong> Consider the LTI system
          \\[
            \\dot{x} = Ax + Bu,\\quad u = -Kx,
          \\]
          with
          \\[
            A=\\begin{bmatrix}
            0 & 1 \\\\[-2pt]
            -4 & -3
            \\end{bmatrix},\\quad
            B=\\begin{bmatrix}0\\\\1\\end{bmatrix}.
          \\]
          Place the closed-loop poles at \\(\\{-2,\\,-6\\}\\).
          Which feedback gain \\(K=[k_1\\;k_2]\\) is correct?
        </div>
      `,
      options: [
        'K = [8, 5]',
        'K = [7, 5]',
        'K = [8, 4]',
        'K = [9, 5]',
      ],
      correct: 0,
    },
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
      {/* --- استایل‌های محلی: یکسان‌سازی تیتر سؤال‌ها + پایدارسازی چیدمان آپشن‌ها --- */}
      <style>{`
        /* تیتر سؤال‌ها: h3 و HTML-تیتر (q-title) دقیقاً یک شکل باشند */
        .quiz-question h3,
        .quiz-question .q-title {
          font: inherit;
          font-size: 1.1rem;
          font-weight: 600;
          color: inherit; /* هم‌رنگ با سوال‌های 1 و 2 */
          margin: 0 0 .5rem 0;
          line-height: 1.5;
        }

        /* فاصله‌های داخلی برای متن LaTeX تا مثل h3 جمع‌وجور بمونه */
        .quiz-question .q-title p { margin: .25rem 0; }

        /* کانتینر گزینه‌ها: از جابجایی‌های ناگهانی جلوگیری می‌کند */
        .quiz-options {
          display: grid;
          gap: .35rem;
          margin: .5rem 0 1rem;
        }
        .quiz-options label {
          display: flex;
          align-items: center;
          gap: .5rem;
          padding: .25rem .35rem;
          line-height: 1.4;
        }
        .quiz-options input[type="radio"] {
          flex: 0 0 auto;
        }
      `}</style>

      <header className="section-header">
        <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
        <h1>Quiz for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
        <p>Test your knowledge with this interactive quiz.</p>
      </header>

      <form onSubmit={handleSubmit} className="quiz-form">
        {quizQuestions.map((q) => (
          <div key={q.id} className="quiz-question">
            {/* اگر questionHtml موجود بود، HTML+LaTeX را نشان بده؛ وگرنه متن ساده */}
            {q.questionHtml ? (
              <div
                className="quiz-question-html q-title"
                dangerouslySetInnerHTML={{ __html: q.questionHtml }}
              />
            ) : (
              <h3>{q.question}</h3>
            )}

            <div className="quiz-options">
              {q.options.map((opt, idx) => (
                <label key={idx}>
                  <input
                    type="radio"
                    name={`q${q.id}`}
                    checked={answers[q.id] === idx || false}
                    onChange={() => setAnswers({ ...answers, [q.id]: idx })}
                  />
                  {opt}
                </label>
              ))}
            </div>
          </div>
        ))}
        <button type="submit" className="quiz-submit">Submit Quiz</button>
      </form>

      {score !== null && (
        <p className="quiz-score">Your score: {score} / {quizQuestions.length}</p>
      )}
    </div>
  );
};

export default Quiz;
