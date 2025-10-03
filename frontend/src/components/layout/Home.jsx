// frontend/src/components/Home.jsx

import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import flashIcon from '../../assets/static/flash1.png';
import controllerIcon from '../../assets/static/controller_solver.svg';
import bookIcon from '../../assets/static/book.svg';

// ⬇️ Add an icon image for feedback (PNG/SVG). Update the path/name to your file.
import feedbackIcon from '../../assets/static/feedback.png';

const Home = () => {
  const navigate = useNavigate();
  const cardsRef = useRef([]);

  useEffect(() => {
    const cards = cardsRef.current.filter(Boolean);
    const listeners = [];
    const intervals = [];

    cards.forEach((card) => {
      const handleClick = () => {
        cards.forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        const text = card.querySelector('p').textContent;
        if (text === 'Flash Cart') {
          navigate('/flashcard');
        } else if (text === 'LLM-Agent-Controller') {
          window.location.href = 'http://localhost:8501';
        } else if (text === 'Education') {
          navigate('/education');
        }
      };

      card.addEventListener('click', handleClick);
      listeners.push(() => card.removeEventListener('click', handleClick));

      const interval = setInterval(() => {
        card.classList.add('animate-text');
        setTimeout(() => {
          card.classList.remove('animate-text');
        }, 1200);
      }, 3000);

      intervals.push(interval);
    });

    return () => {
      listeners.forEach((fn) => fn());
      intervals.forEach(clearInterval);
    };
  }, [navigate]);

  return (
    <>
      <div className="card-container">
        <div className="card flash" ref={(el) => (cardsRef.current[0] = el)}>
          <img src={flashIcon} alt="Flash Icon" className="card-icon" />
          <p className="card-text">Flash Cart</p>
        </div>
        <div className="card controller" ref={(el) => (cardsRef.current[1] = el)}>
          <img src={controllerIcon} alt="Controller Icon" className="card-icon" />
          <p className="card-text">LLM-Agent-Controller</p>
        </div>
        <div className="card education" ref={(el) => (cardsRef.current[2] = el)}>
          <img src={bookIcon} alt="Education Icon" className="card-icon" />
          <p className="card-text">Education</p>
        </div>
      </div>

      {/* Bottom-left circular feedback icon (image-based) */}
      <div
        className="feedback-floating-icon"
        role="button"
        tabIndex={0}
        aria-label="Give Feedback"
        onClick={() => navigate('/feedback')}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && navigate('/feedback')}
      >
        <img src={feedbackIcon} alt="Feedback" className="feedback-icon-img" />
      </div>
    </>
  );
};

export default Home;
