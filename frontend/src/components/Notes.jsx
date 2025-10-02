// frontend/src/components/Notes.jsx

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { marked } from 'marked';

const Notes = () => {
  const { slug } = useParams();
  const [content, setContent] = useState('<p className="section-loading">Loading notes…</p>');
  const [title, setTitle] = useState('');

  const COURSE_FILES = {
    'acker-meth': 'content/ackermann.md',
    'step-response': 'content/step-response.md',
    // Add more slugs as needed
  };

  const prettyTitle = {
    'acker-meth': "Ackermann's Formulas Notes",
    'step-response': 'Step Response Notes',
    // Add more
  }[slug] || 'Notes';

  useEffect(() => {
    const loadMarkdown = async () => {
      const mdPath = COURSE_FILES[slug];
      if (!mdPath) {
        setContent('<p className="section-error">Unknown course notes.</p>');
        return;
      }

      try {
        const res = await fetch(`/${mdPath}`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        let md = await res.text();

        const mdDir = "/assets/static/";
        md = md.replace(/<img\s+([^>]*?)src=["'](?!https?:\/\/|\/)([^"']+)["']([^>]*)>/g,
          (_, before, src, after) => `<img ${before}src="${mdDir}${src}"${after}>`
        );

        const html = marked.parse(md);
        setContent(html);

        if (window.MathJax) {
          MathJax.typesetPromise();
        }
      } catch (err) {
        setContent('<p className="section-error">Failed to load notes.</p>');
        console.error(err);
      }
    };

    setTitle(prettyTitle);
    loadMarkdown();
  }, [slug]);

  return (
    <div className="section-wrapper">
      <header className="section-header">
        <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
        <h1>{title}</h1>
      </header>
      <div className="section-card">
        <div className="section-content" dangerouslySetInnerHTML={{ __html: content }} />
      </div>
    </div>
  );
};

export default Notes;