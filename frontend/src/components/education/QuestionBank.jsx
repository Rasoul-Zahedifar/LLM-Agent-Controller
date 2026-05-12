// frontend/src/components/education/QuestionBank.jsx

import { useContext, useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import useFetchJson from '../../hooks/useFetchJson';
import { API_BASE_URL } from '../../constants/constants';
import { PageDataContext } from '../../PageDataContext';
import MathHtml from '../common/MathHtml';
import "./style/Sections.css";

const waitForMathJax = () =>
  new Promise((resolve) => {
    const check = () => {
      if (window.MathJax?.typesetPromise) resolve();
      else setTimeout(check, 50);
    };
    check();
  });

const typesetMath = async (root) => {
  await waitForMathJax();
  try {
    // typeset only inside our content (faster)
    if (root) {
      await window.MathJax.typesetPromise([root]);
    } else {
      await window.MathJax.typesetPromise(); // whole doc
    }
  } catch (e) {
    console.error('MathJax typeset error:', e);
  }
};

const isMathJaxAlreadyProvided = () =>
  Boolean(
    document.getElementById('MathJax-script') ||
      document.getElementById('mathjax-script') ||
      window.MathJax?.typesetPromise
  );

const ensureMathJax = () => {
  // index.html loads MathJax as id="MathJax-script"; do not overwrite window.MathJax
  // or inject a second copy - that triggers "Cannot set property Package" during init.
  if (isMathJaxAlreadyProvided()) {
    return;
  }

  if (!window.MathJax) {
    window.MathJax = {
      tex: {
        inlineMath: [['\\(', '\\)']],
        displayMath: [['\\[', '\\]']],
        processEscapes: true,
      },
      options: {
        skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
      },
      startup: { typeset: false }, // we call typeset ourselves
    };
  }

  const script = document.createElement('script');
  script.id = 'mathjax-script';
  script.async = true;
  script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js';
  script.onload = () => typesetMath(document.body);
  document.head.appendChild(script);
};

const QuestionBank = ({ justShowContents = false, course_slug = "" }) => {
  const { slug: slug_2 } = useParams();
  const slug = course_slug || slug_2;
  const data = useFetchJson(`${API_BASE_URL}/api/education/questionbank`);
  const pageDataContext = useContext(PageDataContext);
  const [aiPractice, setAiPractice] = useState(null);
  const [aiRated, setAiRated] = useState({});

  useEffect(() => {
    ensureMathJax();
  }, []);

  const questions = useMemo(() => {
    return data?.sections?.find((item) => item?.course === slug)?.problems ?? [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, slug]);

  useEffect(() => {
    if (data && !justShowContents) {
      pageDataContext.setPageData({
        ...pageDataContext.pageData,
        data: data?.sections?.find((item) => item?.course === slug) ?? {},
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, slug]);

  useEffect(() => {
    const timer = setTimeout(() => {
      typesetMath();
    }, 100);
    return () => clearTimeout(timer);
  }, [questions]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!slug || !Array.isArray(questions) || questions.length === 0) {
        setAiPractice(null);
        return;
      }
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("access_token") ||
        localStorage.getItem("admin_token") ||
        "";
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      try {
        // Fast path: accepted pool
        const pickRes = await fetch(
          `${API_BASE_URL}/api/journey/ai-practice/pick?lesson_slug=${encodeURIComponent(slug)}`,
          { headers },
        );
        if (pickRes.ok) {
          const pickJson = await pickRes.json();
          if (!cancelled && pickJson?.question) {
            setAiPractice(pickJson.question);
            return;
          }
        }
        // Fallback: generate one from middle seed
        const seed = questions[Math.floor(questions.length / 2)] || questions[0];
        if (!seed) return;
        const genRes = await fetch(`${API_BASE_URL}/api/journey/ai-practice/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...headers },
          body: JSON.stringify({ lessonSlug: slug, seedProblem: seed }),
        });
        if (!genRes.ok) return;
        const genJson = await genRes.json();
        if (!cancelled && genJson?.question) {
          setAiPractice(genJson.question);
        }
      } catch {
        // silent: AI item is optional
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [slug, questions]);

  const mixedQuestions = useMemo(() => {
    if (!aiPractice || !questions.length) return questions;
    const idx = Math.max(1, Math.floor(questions.length * 0.5));
    const aiItem = {
      id: aiPractice.id,
      title: aiPractice.title || "AI-generated practice variant",
      question: aiPractice.question,
      solution: aiPractice.solution,
      aiGenerated: true,
      ai_type: "practice",
    };
    return [...questions.slice(0, idx), aiItem, ...questions.slice(idx)];
  }, [questions, aiPractice]);

  const submitAiRating = async (item, rating) => {
    if (!item?.id || !item?.aiGenerated) return;
    if (aiRated[item.id]) return;
    setAiRated((prev) => ({ ...prev, [item.id]: rating }));
    try {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("access_token") ||
        localStorage.getItem("admin_token") ||
        "";
      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;
      await fetch(`${API_BASE_URL}/api/journey/ai-practice/${encodeURIComponent(String(item.id))}/rate`, {
        method: "POST",
        headers,
        body: JSON.stringify({ rating }),
      });
    } catch {
      // local feedback still useful
    }
  };

  // === UI ===
  const content = (
    <section className="question-list">
      {mixedQuestions.map((q) => (
        <div key={q.id} className={`question-card${q.aiGenerated ? " question-card--ai" : ""}`}>
          <h3>{q.title || `Question ${q.id}`}</h3>
          {q.aiGenerated ? <p className="question-ai-chip">AI-generated variant</p> : null}
          <MathHtml className="question-html" html={q.question} />
          {/* Typeset newly revealed math when the details element is toggled */}
          <details onToggle={(e) => typesetMath(e.currentTarget)}>
            <summary>View Answer</summary>
            <MathHtml className="answer-html" html={q.solution} />
          </details>
          {q.aiGenerated ? (
            <div className="question-ai-rating">
              {aiRated[q.id] ? (
                <p>Thanks for rating: {"★".repeat(aiRated[q.id])}</p>
              ) : (
                <div className="question-ai-stars">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} type="button" onClick={() => void submitAiRating(q, star)} aria-label={`${star} star`}>
                      {"★".repeat(star)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      ))}
      {mixedQuestions.length === 0 && <p className="loading">No questions yet for this subject.</p>}
    </section>
  );

  if (justShowContents) return content;

  const coursePath = `/education/course/${slug}`;

  return (
    <div className="section-wrapper question-bank-page">
      <header className="section-header question-bank-header">
        <div className="question-bank-topbar">
          <Link to={coursePath} className="question-bank-nav-link">
            <span aria-hidden="true">&lt;</span>
            <span>Back to Course Menu</span>
          </Link>
        </div>
        <h1 className="question-bank-title">Question Bank for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
      </header>
      {content}
    </div>
  );
};

export default QuestionBank;

