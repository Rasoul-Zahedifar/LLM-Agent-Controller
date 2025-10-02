// frontend/src/components/FlashCardTopics.jsx

import { Link } from 'react-router-dom';

const FlashCardTopics = () => {
  const topics = [
    { name: 'System Characteristics', path: '/flashcard/system-characteristics', active: true },
    { name: 'Steady-State Error', path: '#', active: false },
    { name: 'Time Response', path: '#', active: false },
    { name: 'Stability Analysis', path: '#', active: false },
    { name: 'Bode Plot', path: '#', active: false },
    { name: 'Root Locus', path: '#', active: false },
    { name: 'PID Controller', path: '#', active: false },
    { name: 'Optimal Control', path: '#', active: false },
  ];

  return (
    <div className="wrapper" aria-label="Control Topics">
      <header>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '10px 20px',
              background: 'linear-gradient(145deg, #2a9d8f, #2cbd8d)',
              color: 'white',
              textDecoration: 'none',
              borderRadius: '25px',
              fontWeight: 600,
              transition: 'transform 0.2s, box-shadow 0.2s',
              boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
            }}
            onMouseOver={(e) => {
              e.target.style.transform = 'translateY(-2px)';
              e.target.style.boxShadow = '0 6px 20px rgba(0,0,0,0.3)';
            }}
            onMouseOut={(e) => {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = '0 4px 15px rgba(0,0,0,0.2)';
            }}
          >
            ← Back to Home
          </Link>
        </div>
        <h1>Flashcard</h1>
        <p>Choose the topic you want to explore:</p>
      </header>

      <section className="topics">
        {topics.map((topic, index) =>
          topic.active ? (
            <Link key={index} to={topic.path}>
              <article className="blob-pill">
                <h3 className="blob-pill__label">{topic.name}</h3>
                <span className="blob-pill__inner">
                  <span className="blob-pill__blobs">
                    <span className="blob-pill__blob"></span>
                    <span className="blob-pill__blob"></span>
                    <span className="blob-pill__blob"></span>
                    <span className="blob-pill__blob"></span>
                  </span>
                </span>
              </article>
            </Link>
          ) : (
            <article key={index} className="blob-pill" style={{ opacity: 0.5, cursor: 'not-allowed' }}>
              <h3 className="blob-pill__label">{topic.name}</h3>
              <span className="blob-pill__inner">
                <span className="blob-pill__blobs">
                  <span className="blob-pill__blob"></span>
                  <span className="blob-pill__blob"></span>
                  <span className="blob-pill__blob"></span>
                  <span className="blob-pill__blob"></span>
                </span>
              </span>
            </article>
          )
        )}
      </section>

      <svg xmlns="http://www.w3.org/2000/svg" version="1.1" style={{ position: 'absolute', width: 0, height: 0 }}>
        <defs>
          <filter id="goo">
            <feGaussianBlur in="SourceGraphic" result="blur" stdDeviation="10"></feGaussianBlur>
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0
                      0 1 0 0 0
                      0 0 1 0 0
                      0 0 0 21 -7"
              result="goo"
            ></feColorMatrix>
            <feBlend in2="goo" in="SourceGraphic" result="mix"></feBlend>
          </filter>
        </defs>
      </svg>
    </div>
  );
};

export default FlashCardTopics;