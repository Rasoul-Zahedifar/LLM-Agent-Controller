// frontend/src/components/flashcards/FlashCardTopics.jsx

import React from "react";
import { Link, useLocation } from "react-router-dom";
import { getFlashcardHubBackLink } from "../layout/DeltaLearningPath/config/lessonStudyLinks";
import "./style/FlashCardTopics.css";

const FlashCardTopics = () => {
  const location = useLocation();
  const back = getFlashcardHubBackLink(location.search);
  const withCurrentSearch = (path) => {
    const base = String(path || "#");
    if (base === "#") return "#";
    if (!location.search) return base;
    return `${base}${base.includes("?") ? "&" : "?"}${location.search.replace(/^\?/, "")}`;
  };

  const topics = [
    { name: 'System Characteristics', path: '/flashcard/system-characteristics', active: true },
    { name: 'Open-Loop vs Closed-Loop', path: '#', active: false },
    { name: 'Feedback: Pros & Cons', path: '#', active: false },
    { name: 'Disturbance Rejection', path: '#', active: false },
    { name: 'Sensitivity to Parameter Variations', path: '#', active: false },
    
    { name: 'Physical Meaning of Poles', path: '#', active: false },
    { name: 'Pole Location & Stability', path: '#', active: false },
    { name: 'Effect of Zeros on Transient Response', path: '#', active: false },
    { name: 'Dominant Poles', path: '#', active: false },
    
    { name: 'Rise Time, Settling Time & Overshoot', path: '#', active: false },
    { name: 'Damping Ratio Interpretation', path: '#', active: false },
    { name: 'Natural Frequency', path: '#', active: false },
    { name: 'First vs Second-Order Systems', path: '#', active: false },
    
    { name: 'Stability Definition', path: '#', active: false },
    { name: 'Absolute vs Relative Stability', path: '#', active: false },
    { name: 'Stability–Performance Trade-off', path: '#', active: false },
    { name: 'Conditional Stability', path: '#', active: false },

    { name: 'System Type (0, 1, 2)', path: '#', active: false },
    { name: 'Static Error Constants (Kp, Kv, Ka)', path: '#', active: false },
    { name: 'Input Type vs Steady-State Error', path: '#', active: false },

    { name: 'Purpose of Root Locus', path: '#', active: false },
    { name: 'Effect of Gain on Pole Locations', path: '#', active: false },
    { name: 'Why Adding Zeros Speeds Up Response', path: '#', active: false },
    { name: 'Root Locus Design Trade-offs', path: '#', active: false },

    { name: 'Meaning of Frequency Response', path: '#', active: false },
    { name: 'Gain Margin & Phase Margin', path: '#', active: false },
    { name: 'Bandwidth Interpretation', path: '#', active: false },
    { name: 'Resonance', path: '#', active: false },

    { name: 'Proportional (P) Control', path: '#', active: false },
    { name: 'Integral (I) Control', path: '#', active: false },
    { name: 'Derivative (D) Control', path: '#', active: false },
    { name: 'PID Controller Effects', path: '#', active: false },
  ];

  return (
    <div className="wrapper" aria-label="Control Topics">
      <div className="back-button">
        <Link
          to={back.to}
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
          {back.label}
        </Link>
      </div>
      <header className="flashcards-header">
        <h1>Flashcard</h1>
        <p>Choose the topic you want to explore:</p>
      </header>

      <section className="topics">
        {topics.map((topic, index) =>
          topic.active ? (
            <Link key={index} to={withCurrentSearch(topic.path)}>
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