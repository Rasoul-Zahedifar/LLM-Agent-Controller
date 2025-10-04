// frontend/src/components/Notes.jsx

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';

const Notes = ({justShowContents=false}) => {
  const { slug } = useParams();
  const [content, setContent] = useState('<p class="section-loading">Loading notes…</p>');
  const [title, setTitle] = useState('');

  // Normalize the incoming slug (spaces -> hyphens, lowercase)
  const canonicalSlug = String(slug || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')      // spaces -> hyphens
    .replace(/-+/g, '-');      // collapse multiple hyphens

  // Map *canonical* slugs to files under /public/content/
  const COURSE_FILES = {
    'ackermann': 'content/ackermann.html',
    'acker-meth': 'content/ackermann.html',
    'step-response': 'content/step-response.html',
    'pole-placement': 'content/pole-placement.html',
    // Add more canonical slugs here...
  };

  const TITLES = {
    'ackermann': "Ackermann's Formulas Notes",
    'acker-meth': "Ackermann's Formulas Notes",
    'step-response': 'Step Response Notes',
    'pole-placement': 'Pole Placement'
  };

  const prettyTitle = TITLES[canonicalSlug] || 'Notes';

  useEffect(() => {
    const loadHtml = async () => {
      const filePath = COURSE_FILES[canonicalSlug];

      if (!filePath) {
        console.warn('[Notes] Unknown slug:', slug, '-> canonical:', canonicalSlug);
        setContent('<p class="section-error">Unknown course notes.</p>');
        return;
      }

      try {
        // IMPORTANT: put your files under /public/content/ so /content/... is served
        const res = await fetch(`/${filePath}`);
        if (!res.ok) throw new Error('HTTP ' + res.status);

        let html = await res.text();

        // If your HTML uses relative <img src="..."> paths, prefix to your static dir (/public/assets/static/)
        const staticDir = '/assets/static/';
        html = html.replace(
          /<img\s+([^>]*?)src=["'](?!https?:\/\/|\/)([^"']+)["']([^>]*)>/g,
          (_, before, src, after) => `<img ${before}src="${staticDir}${src}"${after}>`
        );

        setContent(html);
      } catch (err) {
        console.error('[Notes] Failed to load', filePath, err);
        setContent('<p class="section-error">Failed to load notes.</p>');
      }
    };

    setTitle(prettyTitle);
    loadHtml();
  }, [slug, canonicalSlug, prettyTitle]);

  // 🔑 Re-typeset after content changes
  useEffect(() => {
    if (window.MathJax && typeof window.MathJax.typesetPromise === 'function') {
      window.MathJax.typesetPromise();
    }
  }, [content]);

  if(justShowContents){
    return(
      <div
          className="section-content"
          dangerouslySetInnerHTML={{ __html: content }}
        />
      )
  }

  return (
    <div className="section-wrapper">
      <header className="section-header">
        <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
        <h1>{title}</h1>
      </header>
      <div className="section-card">
        <div
          className="section-content"
          dangerouslySetInnerHTML={{ __html: content }}
        />
      </div>
    </div>
  );
};

export default Notes;
