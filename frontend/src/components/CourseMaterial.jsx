// frontend/src/componments/CourseMaterial.jsx

import { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { marked } from 'marked';

const CourseMaterial = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const slug = params.get('slug');
  const [content, setContent] = useState('<p className="education-loading">Loading course material…</p>');
  const [title, setTitle] = useState('');

  const COURSE_FILES = {
    'acker meth': 'content/ackermann.md',
    'step response': 'content/step-response.md',
  };

  const prettyTitle = {
    'acker meth': "Ackermann's Formulas",
    'step response': 'Step Response',
  }[slug] || 'Course';

useEffect(() => {
  const loadMarkdown = async () => {
    const mdPath = COURSE_FILES[slug];
    if (!mdPath) {
      setContent('<p className="education-error">Unknown course.</p>');
      return;
    }

    try {
      const res = await fetch(`/${mdPath}`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      let md = await res.text();

      const mdDir = "/assets/static/"; // Ensure this matches your served static path
      md = md.replace(/<img\s+([^>]*?)src=["'](?!https?:\/\/|\/)([^"']+)["']([^>]*)>/g,
        (_, before, src, after) => {
          console.log(`Replacing image src: ${src} with ${mdDir}${src}`); // Debug log
          return `<img ${before}src="${mdDir}${src}"${after}>`;
        }
      );

      const html = marked.parse(md);
      setContent(html);

      if (window.MathJax) {
        MathJax.typesetPromise();
      }
    } catch (err) {
      setContent('<p className="education-error">Failed to load material.</p>');
      console.error(err);
    }
  };

  setTitle(prettyTitle);
  loadMarkdown();
}, [slug]);

  return (
    <div className="education-container">
      <header className="education-header">
        <Link to="/education" className="education-back-link">← Back to courses</Link>
        <span className="education-muted">{title}</span>
      </header>

      <div className="education-card">
        <div className="education-content" dangerouslySetInnerHTML={{ __html: content }} />
      </div>
    </div>
  );
};

export default CourseMaterial;