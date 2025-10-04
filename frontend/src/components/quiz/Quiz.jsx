// frontend/src/components/Quiz.jsx

import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';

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

const Quiz = ({justShowContents=false}) => {
  const { slug } = useParams();
  const [score, setScore] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [openSolution, setOpenSolution] = useState({}); // accordion per question

  // Load MathJax once
  useEffect(() => {
    ensureMathJax();
  }, []);

  // Typeset whenever DOM math changes
  useEffect(() => {
    typesetMath();
  }, [answers, score, openSolution, submitted]);

  // ───────────────────────────────────────────
  // Questions (IMPORTANT: Use \( ... \) for inline, and \[ ... \] for display)
  // ───────────────────────────────────────────
  const quizQuestions = [
    {
      id: 1,
      questionHtml: `
        <div class="q-title">
          <strong>Problem 1:</strong> Consider the LTI system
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
      answerHtml: `
        <section>
          <div class="solution grid">
            <h2>Step 1 — Controllability</h2>
            <p>
              Compute
              \\[
                AB=\\begin{bmatrix}1\\\\-3\\\\-3\\end{bmatrix},\\qquad
                A^2B=\\begin{bmatrix}-3\\\\7\\\\9\\end{bmatrix}.
              \\]
              Thus the controllability matrix is
              \\[
                M=[\\,B\\;\\;AB\\;\\;A^2B\\,]=
                \\begin{bmatrix}
                  0&1&-3\\\\
                  1&-3&7\\\\
                  1&-3&9
                \\end{bmatrix},
              \\]
              with \\(\\det(M)=-2\\ne0\\), hence \\((A,B)\\) is controllable.
            </p>

            <h2>Step 2 — Desired characteristic polynomial</h2>
            <p>
              With poles \\(\\{-2,\\,-3\\pm2j\\}\\) we have
              \\[
                p_{\\text{des}}(s)=(s+2)\\big((s+3)^2+2^2\\big)=(s+2)(s^2+6s+13)=s^3+8s^2+25s+26.
              \\]
              Hence \\(\\alpha_2=8\\), \\(\\alpha_1=25\\), \\(\\alpha_0=26\\).
            </p>

            <h2>Step 3 — Ackermann’s formula (explicit numbers)</h2>
            <p>
              Ackermann’s formula for \\(u=-Kx\\):
              \\[
                K=e_n^{\\top}M^{-1}\\,\\phi(A),\\qquad e_n^{\\top}=[0\\;0\\;1],
              \\]
              where \\(\\phi(A)=A^3+\\alpha_2A^2+\\alpha_1A+\\alpha_0I\\).
              First,
              \\[
                M^{-1}=
                \\begin{bmatrix}
                  3&0&1\\\\
                  1&-\\tfrac{3}{2}&\\tfrac{3}{2}\\\\
                  0&-\\tfrac{1}{2}&\\tfrac{1}{2}
                \\end{bmatrix},\\quad
                e_n^{\\top}M^{-1}=[\\,0\\;,-\\tfrac{1}{2}\\;,\\tfrac{1}{2}\\,].
              \\]
              Next,
              \\[
                \\phi(A)=A^3+8A^2+25A+26I=
                \\begin{bmatrix}
                  16&8&0\\\\
                  -16&-8&0\\\\
                  -2&4&-10
                \\end{bmatrix}.
              \\]
              Therefore,
              \\[
              \\begin{aligned}
                K&=(e_n^{\\top}M^{-1})\\,\\phi(A)\\\\
                  &=\\big[\\,0\\;,-\\tfrac{1}{2}\\;,\\tfrac{1}{2}\\,\\big]
                    \\begin{bmatrix}
                      16&8&0\\\\
                      -16&-8&0\\\\
                      -2&4&-10
                    \\end{bmatrix}\\\\
                  &=\\boxed{[\\,7\\;\\;6\\;\\;-5\\,]}.
              \\end{aligned}
              \\]
            </p>

            <h2>Step 4 — Verification</h2>
            <p>
              The closed-loop matrix is \\(A_{\\text{cl}}=A-BK\\) and its characteristic polynomial is
            </p>
            \\[
              \\det\\!\\big(sI-(A-BK)\\big)=(s+2)(s^2+6s+13)=s^3+8s^2+25s+26,
            \\]
            <p>
              matching the desired one. Hence the closed-loop eigenvalues are exactly \\( -2,\\,-3\\pm2j \\).
            </p>

            <div class="answer">✅ Correct option: <strong>A</strong> &nbsp;—&nbsp; <em>K = [7, 6, -5]</em></div>
          </div>
        </section>
      `,
    },
    {
      id: 2,
      questionHtml: `
        <div class="q-title">
          <strong>Problem 2:</strong> Consider the LTI system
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
      // ⬇️ پاسخ سؤال ۲ با همان قالب/ساختار سؤال ۱ (یکپارچه)
      answerHtml: `
        <section>
          <div class="solution grid">
            <h2>Step 1 — Controllability</h2>
            <p>
              The controllability matrix is
              \\[
              M = [\\,B \\;\\; AB\\,] =
              \\begin{bmatrix}
              0 & 1 \\\\
              1 & -3
              \\end{bmatrix}, \\qquad
              \\det(M) = -1 \\neq 0.
              \\]
              Hence, \\((A,B)\\) is controllable and pole placement is feasible.
            </p>

            <h2>Step 2 — Desired characteristic polynomial</h2>
            <p>
              With desired poles \\(-2\\) and \\(-6\\),
              \\[
              p_{des}(s) = (s+2)(s+6) = s^2 + 8s + 12.
              \\]
              So the target coefficients are \\(\\alpha_1 = 8\\), \\(\\alpha_0 = 12\\)
              (i.e., \\(s^2 + \\alpha_1 s + \\alpha_0\\)).
            </p>

            <h2>Step 3 — Ackermann’s formula</h2>
            <p>
              For \\(u = -Kx\\) and \\(n=2\\),
              \\[
              K = e_2^{\\top} M^{-1}\\, \\phi(A), \\qquad e_2^{\\top} = [0 \\;\\; 1],
              \\]
              where
              \\[
              \\phi(A) = A^2 + \\alpha_1 A + \\alpha_0 I.
              \\]
              Compute the needed terms explicitly:
              \\[
              A^2 = \\begin{bmatrix}-4 & -3\\\\ 12 & 5\\end{bmatrix}, \\quad
              \\phi(A) = A^2 + 8A + 12I
              = \\begin{bmatrix} 8 & 5 \\\\ -20 & -7 \\end{bmatrix}.
              \\]
              Also
              \\[
              M^{-1} = \\begin{bmatrix}3 & 1\\\\ 1 & 0\\end{bmatrix},
              \\quad
              e_2^{\\top} M^{-1} = [\\,1 \\;\\; 0\\,].
              \\]
              Therefore
              \\[
              K = [\\,1 \\;\\; 0\\,]\\; \\phi(A) = \\boxed{[\\,8 \\;\\; 5\\,]}.
              \\]
            </p>

            <h2>Step 4 — Verification</h2>
            <p>
              The closed-loop matrix is \\(A_{cl} = A - BK\\).
              Its characteristic polynomial is
            </p>
            \\[
            \\det\\!\\big(sI - (A - BK)\\big) = s^2 + 8s + 12,
            \\]
            <p>
              which has roots \\(-2\\) and \\(-6\\) exactly as desired.
              Thus \\(K = [8\\;\\;5]\\) meets the specification.
            </p>

            <div class="answer">✅ Correct option: <strong>A</strong> &nbsp;—&nbsp; <em>K = [8, 5]</em></div>
          </div>
        </section>
      `,
    },
  ];

  // ───────────────────────────────────────────
  // Submit
  // ───────────────────────────────────────────
  const handleSubmit = (e) => {
    e.preventDefault();
    if (submitted) return;
    let newScore = 0;
    quizQuestions.forEach((q) => {
      if (answers[q.id] === q.correct) newScore++;
    });
    setScore(newScore);
    setSubmitted(true);
  };

  // ───────────────────────────────────────────
  return (
    <div className="section-wrapper">
      {/* Component-scoped tweaks; بقیه استایل‌ها از CSS سراسری سایت شما می‌آیند */}
      <style>{`
        /* ثابت نگه‌داشتن عرض صفحه: همیشه اسکرول عمودی را نشان بده تا پرش عرض نداشته باشیم */
        html, body { overflow-y: scroll; }
        /* اگر کانتینر شما ارتفاعش تغییر کرد، باز هم عرض ثابت می‌ماند */
        .section-wrapper { min-height: 100vh; }

        /* Question title: unify look for plain text and HTML blocks */
        .quiz-question h3,
        .quiz-question .q-title {
          font: inherit;
          font-size: 1.1rem;
          font-weight: 600;
          color: inherit;
          margin: 0 0 .5rem 0;
          line-height: 1.5;
        }
        .quiz-question .q-title p { margin: .25rem 0; }

        /* Options */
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

        /* Correct / incorrect markers */
        .indicator { margin-left: .4rem; font-weight: 700; }
        .indicator.ok { color: #38c172; }   /* green */
        .indicator.bad { color: #e3342f; }  /* red */

        /* Right-aligned Show Solution button (only appears after submit) */
        .solution-actions {
          display: flex;
          justify-content: flex-end;
          margin: .25rem 0 .6rem;
        }
        .solution-toggle {
          background: linear-gradient(135deg, #2a324f, #3a4370);
          color: #eaf2ff;
          border: 1px solid #32406a;
          padding: .48rem .85rem;
          border-radius: 10px;
          cursor: pointer;
          font-weight: 700;
          letter-spacing: .2px;
          transition: transform .08s ease, box-shadow .2s ease, background .2s ease;
        }
        .solution-toggle:hover {
          transform: translateY(-1px);
          box-shadow: 0 6px 18px rgba(0,0,0,.25);
          background: linear-gradient(135deg, #303a5d, #475189);
        }
        .solution-toggle:disabled { opacity: .6; cursor: not-allowed; }

        /* Collapsible panel (smooth accordion) */
        .collapse {
          max-height: 0;
          overflow: hidden;
          transition: max-height .35s ease;
        }
        .collapse.open {
          max-height: 2000px; /* Increase if you have very large content */
        }

        /* Answer panel box (readable on dark blue bg) */
        .solution-wrapper {
          max-width: 100%;
          border: 1px solid #32406a;
          background: #151b2b;
          border-radius: 12px;
          overflow: hidden;
        }
        .solution-inner {
          padding: 1rem 1.1rem;
          max-width: 100%;
          color: #e8f0ff; /* brighter text for readability */
        }

        /* Typography inside solution */
        .solution-inner h2,
        .solution-inner h3 { color: #9bffde; margin: .6rem 0 .35rem; }
        .solution-inner p { color: #d8e6ff; margin: .35rem 0; }
        .solution-inner ul,
        .solution-inner ol { color: #d8e6ff; margin: .35rem 0 .5rem 1.2rem; }
        .solution-inner .answer { color: #3ddc97; font-weight: 700; margin-top: .5rem; }

        /* details/summary (اگر در HTML پاسخ‌ها استفاده شود) */
        .solution-inner details {
          background: #1a2138;
          border: 1px solid #2f3a60;
          border-radius: 10px;
          padding: .5rem .75rem;
        }
        .solution-inner details + details { margin-top: .6rem; }
        .solution-inner summary {
          cursor: pointer;
          color: #9bd0ff;
          font-weight: 700;
          list-style: none;
        }
        .solution-inner summary::-webkit-details-marker { display: none; }
        .solution-inner details[open] { border-color: #3a4a7a; }

        /* Code blocks */
        .solution-inner code {
          background: #0f1220;
          color: #e9f2ff;
          padding: .12rem .32rem;
          border-radius: 6px;
          border: 1px solid #2b3353;
        }
        .solution-inner .block {
          display: block;
          margin-top: .35rem;
          padding: .5rem .6rem;
          border-radius: 8px;
        }

        /* Let MathJax inherit text color */
        .solution-inner .mjx-container { color: inherit; }

        /* Prevent over-expansion due to long code/formulas/images */
        .solution-inner pre,
        .solution-inner code { white-space: pre-wrap; word-break: break-word; }
        .solution-inner img { max-width: 100%; height: auto; }
      `}</style>
      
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
            {q.questionHtml ? (
              <div
                className="quiz-question-html q-title"
                dangerouslySetInnerHTML={{ __html: q.questionHtml }}
              />
            ) : (
              <h3>{q.question}</h3>
            )}

            {/* Options */}
            <div className="quiz-options">
              {q.options.map((opt, idx) => {
                const chosen = answers[q.id];
                const isCorrect = idx === q.correct;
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
                      __html: q.answerHtml || '<p>No answer provided yet.</p>',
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
