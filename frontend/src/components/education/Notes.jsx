// frontend/src/components/education/Notes.jsx

import { useContext, useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';     // collapse multiple hyphens
import useFetchJson from '../../hooks/useFetchJson';
import { PageDataContext } from '../../PageDataContext';
import "./style/Sections.css";

const COURSE_FILES = {
  'ackermann': '/content/ackermann.json',
  'step-response': '/content/step-response.json',
  'pole-placement': '/content/pole-placement.json',
};

const TITLES = {
  'ackermann': "Ackermann's Formulas Notes",
  'step-response': 'Step Response Notes',
  'pole-placement': 'Pole Placement'
};

const typesetMath = () => {
  if (window.MathJax && window.MathJax.typesetPromise) {
    window.MathJax.typesetPromise();
  }
};

const Notes = ({justShowContents=false, course_slug=""}) => {
  const { slug:slug_2 } = useParams();
  const slug = course_slug || slug_2
  const canonicalSlug = String(slug || '')
  .trim()
  .toLowerCase()
  .replace(/\s+/g, '-')      // spaces -> hyphens
  .replace(/-+/g, '-');

  const [content, setContent] = useState('<p class="section-loading">Loading notes…</p>');
  const [title, setTitle] = useState('');
  const data = useFetchJson(COURSE_FILES[canonicalSlug]);
  const pageDataContext = useContext(PageDataContext);

  const htmlData = useMemo(() => {
    if(data){
      return Object.values(data).join(" ");
    }
    return "";
  }, [data])


  const prettyTitle = TITLES[canonicalSlug] || 'Notes';

  useEffect(()=>{
    if(data && !justShowContents){
      pageDataContext.setPageData({
        ...pageDataContext.pageData,
        data,
      })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  useEffect(() => {
    const staticDir = '/assets/static/';
    const html = htmlData.replace(
      /<img\s+([^>]*?)src=["'](?!https?:\/\/|\/)([^"']+)["']([^>]*)>/g,
      (_, before, src, after) => `<img ${before}src="${staticDir}${src}"${after}>`
    );

    setContent(html);
    setTitle(prettyTitle);
  }, [course_slug, slug_2, slug, canonicalSlug, prettyTitle, htmlData]);

  useEffect(() => {
    const timer = setTimeout(() => {
      typesetMath();
    }, 100);

    return ()=> clearTimeout(timer);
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
