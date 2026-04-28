// frontend/src/components/education/QuestionBank.jsx

import { useContext, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import useFetchJson from '../../hooks/useFetchJson';
import { PageDataContext } from '../../PageDataContext';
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
  const data = useFetchJson('/content/questionbank.json');
  const pageDataContext = useContext(PageDataContext);

  useEffect(() => {
    ensureMathJax();
  }, []);

  const questions = useMemo(() => {
    return data?.sections?.find((item) => item?.course == slug)?.problems ?? [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  useEffect(() => {
    if (data && !justShowContents) {
      pageDataContext.setPageData({
        ...pageDataContext.pageData,
        data: data?.sections?.find((item) => item?.course == slug) ?? {},
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  useEffect(() => {
    const timer = setTimeout(() => {
      typesetMath();
    }, 100);
    return () => clearTimeout(timer);
  }, [questions]);

  // === UI ===
  const content = (
    <section className="question-list">
      {questions.map((q) => (
        <div key={q.id} className="question-card">
          <h3>{q.title || `Question ${q.id}`}</h3>
          <div className="question-html" dangerouslySetInnerHTML={{ __html: q.question }} />
          {/* Typeset newly revealed math when the details element is toggled */}
          <details onToggle={(e) => typesetMath(e.currentTarget)}>
            <summary>View Answer</summary>
            <div className="answer-html" dangerouslySetInnerHTML={{ __html: q.solution }} />
          </details>
        </div>
      ))}
      {questions.length === 0 && <p className="loading">No questions yet for this subject.</p>}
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

