// frontend/src/components/education/Quiz.jsx

import { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import useFetchJson from '../../hooks/useFetchJson';
import { PageDataContext } from '../../PageDataContext';
import fetchInstance from '../../api/fetchInstance';
import { API_BASE_URL, STORAGE_KEYS } from '../../constants/constants';
import "./style/Sections.css";
// --------------------------------------------------
// MathJax helpers (load once + typeset on change)
// --------------------------------------------------
const ensureMathJax = () => {
  const alreadyProvided =
    document.getElementById("MathJax-script") ||
    document.getElementById("mathjax-script") ||
    window.MathJax?.typesetPromise;
  if (alreadyProvided) {
    return;
  }
  if (!window.MathJax) {
    window.MathJax = {
      tex: {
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
  }
  const script = document.createElement('script');
  script.id = 'mathjax-script';
  script.async = true;
  script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
  document.head.appendChild(script);
};

const typesetMath = () => {
  if (window.MathJax && window.MathJax.typesetPromise) {
    window.MathJax.typesetPromise();
  }
};

const stripHtml = (input = '') =>
  String(input)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const getAuthToken = () =>
  localStorage.getItem(STORAGE_KEYS.TOKEN) ||
  localStorage.getItem('token') ||
  localStorage.getItem('access_token') ||
  localStorage.getItem('admin_token') ||
  '';

const normalizeStreamText = (rawText = '') => {
  const text = String(rawText || '').trim();
  if (!text) return '';
  if (!text.includes('data:')) return text;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.replace(/^data:\s*/, ''))
    .filter((line) => line && line !== '[DONE]')
    .map((payload) => {
      if (!(payload.startsWith('{') && payload.endsWith('}'))) return payload;
      try {
        const parsed = JSON.parse(payload);
        if (typeof parsed?.text === 'string') return parsed.text;
        if (typeof parsed?.content === 'string') return parsed.content;
        if (typeof parsed?.response === 'string') return parsed.response;
      } catch {
        return payload;
      }
      return payload;
    })
    .filter(Boolean);

  return lines.join('\n').trim() || text;
};

const Quiz = ({
  justShowContents = false,
  course_slug = "",
  onSubmitResult = null,
  enableSmartFeedback = false,
}) => {
  const pageDataContext = useContext(PageDataContext);
  const { slug:slug_2 } = useParams();
  const slug = course_slug || slug_2
  const [score, setScore] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [submissionSummary, setSubmissionSummary] = useState(null);
  const [smartFeedback, setSmartFeedback] = useState("");
  const [smartFeedbackLoading, setSmartFeedbackLoading] = useState(false);
  const [smartFeedbackError, setSmartFeedbackError] = useState("");
  const [submitNotice, setSubmitNotice] = useState("");
  const [openSolution, setOpenSolution] = useState({}); // accordion per question
  const smartFeedbackAbortRef = useRef(null);
  const data = useFetchJson('/content/quiz.json');

  const quizQuestions = useMemo(() => {
     return data?.sections?.find(item => item?.course === slug)?.problems ?? []
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])
  const isQuizDataLoading = data === null;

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

  useEffect(() => () => {
    if (smartFeedbackAbortRef.current) {
      smartFeedbackAbortRef.current.abort();
      smartFeedbackAbortRef.current = null;
    }
  }, []);



// --------------------------------------------------
  // Submit
// --------------------------------------------------
  const requestSmartFeedback = async (summary) => {
    if (!enableSmartFeedback) return;

    if (!summary || summary.total <= 0) {
      setSmartFeedback("");
      setSmartFeedbackError("");
      setSmartFeedbackLoading(false);
      return;
    }

    if ((summary.wrongCount || 0) === 0) {
      setSmartFeedback(
        "Great performance. Do one short review pass and explain to yourself why each correct choice is correct."
      );
      setSmartFeedbackError("");
      setSmartFeedbackLoading(false);
      return;
    }

    setSmartFeedbackLoading(true);
    setSmartFeedbackError("");
    setSmartFeedback("");

    try {
      if (smartFeedbackAbortRef.current) {
        smartFeedbackAbortRef.current.abort();
      }
      const abortController = new AbortController();
      smartFeedbackAbortRef.current = abortController;

      const token = getAuthToken();
      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const wrongItems = (summary.wrongQuestions || []).slice(0, 8).map((item) => ({
        question: stripHtml(item.questionText || item.question || `Question ${item.order}`),
        your_answer: item.selectedOptionText || "No answer",
        correct_answer: item.correctOptionText || "Not available",
      }));

      const prompt = [
        "You are an expert adaptive tutor for control systems.",
        "Respond in English.",
        `Course slug: ${slug}`,
        `Quiz score: ${summary.score}/${summary.total} (${Math.round(summary.percentage)}%).`,
        `Correct: ${summary.correctCount}, Wrong: ${summary.wrongCount}, Unanswered: ${summary.unansweredCount}.`,
        `Wrong answers details (JSON): ${JSON.stringify(wrongItems)}`,
        "For each wrong answer, explain why it is wrong and what the correct answer means.",
        "Give concise personalized feedback with EXACT sections:",
        "1) Misconception Diagnosis",
        "2) Why the Answer Was Wrong",
        "3) What the Correct Answer Is and Why",
        "4) Quick Review Plan",
        "5) Targeted Practice",
      ].join("\n");

      const locale = typeof navigator !== "undefined" ? navigator.language || "" : "";
      const timezone =
        typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone || "" : "";

      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        signal: abortController.signal,
        headers,
        body: JSON.stringify({
          query: prompt,
          history: [],
          current_page: "/learning",
          page_data: {
            page: "quiz",
            data: {
              journey_scope: "delta-learning",
              lesson: { id: slug, section: "quiz", stage: "quiz-smart-feedback" },
              quiz: {
                score: summary.score,
                total: summary.total,
                percentage: Math.round(summary.percentage),
                wrongItems,
              },
            },
          },
          client_context: {
            route: { pathname: "/learning" },
            request_source: "journey-quiz-smart-feedback",
            request_origin_page: "/learning",
            locale,
            timezone,
          },
          request_context: { source: "journey-quiz-smart-feedback", origin_page: "/learning" },
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error("smart-feedback-failed");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let text = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();

      const cleaned = normalizeStreamText(text);
      if (!cleaned) {
        throw new Error("smart-feedback-empty");
      }
      setSmartFeedback(cleaned);
    } catch (error) {
      if (error?.name === "AbortError") return;
      setSmartFeedbackError(
        "Smart analysis is temporarily unavailable. Review the wrong answers and try the quiz again."
      );
    } finally {
      smartFeedbackAbortRef.current = null;
      setSmartFeedbackLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (submitted) return;

    if (isQuizDataLoading) {
      setSubmitNotice("Quiz data is still loading. Please wait a moment and try again.");
      return;
    }

    if (!quizQuestions.length) {
      setSubmitNotice("No quiz is available for this lesson yet.");
      return;
    }

    setSubmitNotice("");


    const answersToSave = [];
    const questionResults = quizQuestions.map((q, idx) => {
      const selectedOptionIndex = answers[q.id];
      const isAnswered = selectedOptionIndex !== undefined;
      const isCorrect = isAnswered && selectedOptionIndex === q.correct_option;
      const selectedOptionText = isAnswered ? q.options?.[selectedOptionIndex] ?? null : null;
      const correctOptionText = q.options?.[q.correct_option] ?? null;

      // Prepare answer data for saving
      answersToSave.push({
        course_slug: slug,
        question_id: q.id,
        user_answer: isAnswered ? selectedOptionIndex : -1, // -1 if not answered
        correct_answer: q.correct_option,
        score: isCorrect ? 5 : 0
      });

      return {
        id: q.id,
        order: idx + 1,
        isAnswered,
        isCorrect,
        selectedOptionIndex,
        selectedOptionText,
        correctOptionIndex: q.correct_option,
        correctOptionText,
        question: q.question,
        questionText: stripHtml(q.question || `Question ${idx + 1}`),
        solution: q.solution,
      };
    });

    const total = questionResults.length;
    const correctCount = questionResults.filter((item) => item.isCorrect).length;
    const wrongQuestions = questionResults.filter((item) => item.isAnswered && !item.isCorrect);
    const unansweredQuestions = questionResults.filter((item) => !item.isAnswered);
    const summary = {
      score: correctCount,
      total,
      percentage: total > 0 ? (correctCount / total) * 100 : 0,
      correctCount,
      wrongCount: wrongQuestions.length,
      unansweredCount: unansweredQuestions.length,
      wrongQuestions,
      unansweredQuestions,
      questionResults,
    };

    setScore(correctCount);
    setSubmitted(true);
    setSubmissionSummary(summary);

    if (typeof onSubmitResult === 'function') {
      onSubmitResult(summary);
    }
    requestSmartFeedback(summary);

    // Save answers to database
    try {
      await fetchInstance('/api/grade/save-answers', 'POST', {
        answers: answersToSave
      });
    } catch (error) {
      console.error('Failed to save quiz answers:', error);
      // Don't show error to user as quiz submission was successful
    }
  };

// --------------------------------------------------
  return (
    <div className="section-wrapper edu-quiz-page">

      {!justShowContents &&
        (<header className="section-header edu-quiz-header">
          <div className="edu-quiz-topbar">
            <Link to={`/education/course/${slug}`} className="edu-quiz-nav-link">
              <span aria-hidden="true">&lt;</span>
              <span>Back to Course Menu</span>
            </Link>
          </div>
          <h1 className="edu-quiz-title">Quiz for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
        </header>)
      }

      {submitNotice ? <p className="quiz-submit-notice">{submitNotice}</p> : null}

      <form onSubmit={handleSubmit} className="quiz-form" noValidate>
        {quizQuestions.map((q, idx) => (
          <div key={q.id} className="quiz-question">
            <div
              className="quiz-question-number"
              style={{
                display: "inline-block",
                marginBottom: "10px",
                padding: "4px 10px",
                borderRadius: "999px",
                border: "1px solid rgba(42,157,143,0.35)",
                background: "rgba(42,157,143,0.08)",
                color: "#1f6f66",
                fontSize: "12px",
                fontWeight: 700,
              }}
            >
              Question {idx + 1} of {quizQuestions.length}
            </div>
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
                      <span className="indicator ok" aria-label="correct">[Correct]</span>
                    )}
                    {submitted && isChosenWrong && (
                      <span className="indicator bad" aria-label="incorrect">[Incorrect]</span>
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
          type="button"
          className="quiz-submit"
          disabled={submitted}
          aria-disabled={submitted}
          onClick={handleSubmit}
        >
          {submitted ? 'Submitted' : 'Submit Quiz'}
        </button>
      </form>

      {score !== null && (
        <div className="quiz-results-summary">
          <h3>Quiz Result</h3>
          <p className="quiz-score">
            Your score: {score} / {quizQuestions.length}
            {submissionSummary ? ` (${Math.round(submissionSummary.percentage)}%)` : ''}
          </p>

          {submissionSummary ? (
            <div className="quiz-result-stats">
              <span className="quiz-result-stat stat-correct">
                Correct: {submissionSummary.correctCount}
              </span>
              <span className="quiz-result-stat stat-wrong">
                Wrong: {submissionSummary.wrongCount}
              </span>
              <span className="quiz-result-stat stat-unanswered">
                Unanswered: {submissionSummary.unansweredCount}
              </span>
            </div>
          ) : null}

          {enableSmartFeedback && submissionSummary ? (
            <div className="quiz-smart-feedback">
              <h4>Smart Feedback</h4>
              {smartFeedbackLoading ? (
                <p className="quiz-smart-feedback-loading">Analyzing your answers...</p>
              ) : null}
              {!smartFeedbackLoading && smartFeedback ? (
                <div className="quiz-smart-feedback-body">
                  {smartFeedback}
                </div>
              ) : null}
              {!smartFeedbackLoading && !smartFeedback && smartFeedbackError ? (
                <p className="quiz-smart-feedback-error">{smartFeedbackError}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default Quiz;
