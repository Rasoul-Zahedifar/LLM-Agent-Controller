// frontend/src/components/education/Quiz.jsx

import { useState, useEffect, useContext, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import useFetchJson from '../../hooks/useFetchJson';
import { PageDataContext } from '../../PageDataContext';
import fetchInstance from '../../api/fetchInstance';
import "./style/Sections.css";
// ───────────────────────────────────────────
// MathJax helpers (load once + typeset on change)
// ───────────────────────────────────────────
const ensureMathJax = () => {
  // Configure BEFORE loading the script
  if (!window.MathJax && !document.getElementById('mathjax-script')) {
    window.MathJax = {
      tex: {
        packages: { '[+]': ['ams'] },
        // Inline: \( ... \)  or  $ ... $
        inlineMath: [['$', '$'], ['\\(', '\\)']],
        // Display: \[ ... \]  or  $$ ... $$
        displayMath: [['$$', '$$'], ['\\[', '\\]']],
      },
      options: {
        // Skip inside code blocks, etc.
        skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
      },
    };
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

const Quiz = ({ justShowContents = false , course_slug=""}) => {
  const pageDataContext = useContext(PageDataContext);
  const { slug:slug_2 } = useParams();
  const slug = course_slug || slug_2
  const [score, setScore] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [openSolution, setOpenSolution] = useState({}); // accordion per question
  const data = useFetchJson('/content/quiz.json');

  const quizQuestions = useMemo(() => {
     return data?.sections?.find(item => item?.course === slug)?.problems ?? []
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  // Load MathJax once
  useEffect(() => {
    ensureMathJax();
  }, []);
  
  // Typeset whenever DOM math changes
  useEffect(() => {
    const timer = setTimeout(() => {
      typesetMath();
    }, 100);

    return () => clearTimeout(timer);
  }, [answers, score, openSolution, submitted, quizQuestions]);

  useEffect(() => {
    if (data && !justShowContents) {
      pageDataContext.setPageData({
        ...pageDataContext.pageData,
        data: data?.sections?.find(item => item?.course == slug) ?? {},
        answers
      })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, answers])



  // ───────────────────────────────────────────
  // Submit
  // ───────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitted) return;

    let newScore = 0;
    const answersToSave = [];

    quizQuestions.forEach((q) => {
      const isCorrect = answers[q.id] === q.correct_option;
      if (isCorrect) newScore++;

      // Prepare answer data for saving
      answersToSave.push({
        course_slug: slug,
        question_id: q.id,
        user_answer: answers[q.id] || -1, // -1 if not answered
        correct_answer: q.correct_option,
        score: isCorrect ? 1 : 0
      });
    });

    setScore(newScore);
    setSubmitted(true);

    // Save answers to database
    try {
      await fetchInstance('/api/grade/save-answers', 'POST', {
        answers: answersToSave
      });
      console.log('Quiz answers saved successfully');
    } catch (error) {
      console.error('Failed to save quiz answers:', error);
      // Don't show error to user as quiz submission was successful
    }
  };

  // ───────────────────────────────────────────
  return (
    <div className="section-wrapper">

      {!justShowContents &&
        (<header className="section-header">
          <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
          <h1>Quiz for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
          <p>Test your knowledge with this interactive quiz.</p>
        </header>)
      }

      <form onSubmit={handleSubmit} className="quiz-form">
        {quizQuestions.map((q) => (
          <div key={q.id} className="quiz-question">
            {/* Render question text (HTML + LaTeX) */}
            {q.question ? (
              <div
                className="quiz-question-html q-title"
                dangerouslySetInnerHTML={{ __html: q.question }}
              />
            ) : (
              <h3>{q.question}</h3>
            )}

            {/* Options */}
            <div className="quiz-options">
              {q.options.map((opt, idx) => {
                const chosen = answers[q.id];
                const isCorrect = idx === q.correct_option;
                const isChosenWrong = submitted && chosen === idx && !isCorrect;

                return (
                  <label key={idx}>
                    <input
                      type="radio"
                      name={`q${q.id}`}
                      checked={chosen === idx || false}
                      onChange={() => !submitted && setAnswers({ ...answers, [q.id]: idx })}
                      disabled={submitted} // lock after submit
                    />
                    {opt}
                    {submitted && isCorrect && (
                      <span className="indicator ok" aria-label="correct">✅</span>
                    )}
                    {submitted && isChosenWrong && (
                      <span className="indicator bad" aria-label="incorrect">❌</span>
                    )}
                  </label>
                );
              })}
            </div>

            {/* Show/Hide Solution button (only after submit) */}
            {submitted && (
              <div className="solution-actions">
                <button
                  type="button"
                  className="solution-toggle"
                  onClick={() =>
                    setOpenSolution((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                  }
                >
                  {openSolution[q.id] ? 'Hide Solution' : 'Show Solution'}
                </button>
              </div>
            )}

            {/* Collapsible Answer Panel */}
            {submitted && (
              <div className={`collapse ${openSolution[q.id] ? 'open' : ''}`}>
                <div className="solution-wrapper">
                  <div
                    className="solution-inner"
                    dangerouslySetInnerHTML={{
                      __html: q.solution || '<p>No answer provided yet.</p>',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        ))}

        <button
          type="submit"
          className="quiz-submit"
          disabled={submitted}
          aria-disabled={submitted}
        >
          {submitted ? 'Submitted' : 'Submit Quiz'}
        </button>
      </form>

      {score !== null && (
        <p className="quiz-score">Your score: {score} / {quizQuestions.length}</p>
      )}
    </div>
  );
};

export default Quiz;
