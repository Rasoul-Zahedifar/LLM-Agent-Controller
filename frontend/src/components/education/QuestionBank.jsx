// frontend/src/components/education/QuestionBank.jsx
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';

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

const ensureMathJax = () => {
  if (!document.getElementById('mathjax-script')) {
    // Configure BEFORE loading the script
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

    const script = document.createElement('script');
    script.id = 'mathjax-script';
    script.async = true;
    script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js';
    // Once MathJax loads, typeset whatever is on screen
    script.onload = () => typesetMath(document.body);
    document.head.appendChild(script);
  }
};

// ✅ mapping between URL slug and filename (without .js)
const FILE_SLUG_MAP = {
  ackermann: 'ackermann',
  'step-response': 'step response', // if your file name has a space
  'step response': 'step response',
};

const QuestionBank = ({ justShowContents = false }) => {
  const { slug } = useParams();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    ensureMathJax();

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setLoadError('');

        // ✅ Use Vite’s import.meta.glob to pre-import all data files
        const modules = import.meta.glob('../../../public/content/*.js');
        const fileSlug = FILE_SLUG_MAP[slug] || slug;
        const path = `../../../public/content/${fileSlug}.js`;

        if (modules[path]) {
          const mod = await modules[path]();
          if (!cancelled) {
            setQuestions(mod.default || []);
            // Give React a tick to paint, then typeset only our section
            setTimeout(() => {
              const section = document.querySelector('.question-list');
              if (section) typesetMath(section);
            }, 0);
          }
        } else {
          if (!cancelled) {
            setQuestions([]);
            setLoadError(`No question bank found for "${slug}".`);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Error loading question bank:', err);
          setQuestions([]);
          setLoadError(`Failed to load questions for "${slug}".`);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(()=>{
    const timer = setTimeout(()=>{
      typesetMath();
    }, 100);
    return () => clearTimeout(timer);
  }, [questions])

  // === UI ===
  const content = (
    <section className="question-list">
      {loading && <p className="loading">Loading questions...</p>}
      {!loading && loadError && <p className="error">{loadError}</p>}
      {!loading &&
        !loadError &&
        questions.map((q) => (
          <div key={q.id} className="question-card">
            <h3>{q.title || `Question ${q.id}`}</h3>
            <div
              className="question-html"
              dangerouslySetInnerHTML={{ __html: q.questionHtml }}
            />
            {/* Typeset newly revealed math when the details element is toggled */}
            <details onToggle={(e) => typesetMath(e.currentTarget)}>
              <summary>View Answer</summary>
              <div
                className="answer-html"
                dangerouslySetInnerHTML={{ __html: q.answerHtml }}
              />
            </details>
          </div>
        ))}
      {!loading && !loadError && questions.length === 0 && (
        <p className="loading">No questions yet for this subject.</p>
      )}
    </section>
  );

  if (justShowContents) return content;

  return (
    <div className="section-wrapper">
      <header className="section-header">
        <Link to={`/education/course/${slug}`} className="section-back-link">
          ← Back to Menu
        </Link>
        <h1>Question Bank for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
        <p>Browse and practice questions related to the course.</p>
      </header>
      {content}
    </div>
  );
};

export default QuestionBank;
