// frontend/src/components/flashcards/FlashCardCarousel.jsx

import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getFlashcardHubBackLink } from '../layout/DeltaLearningPath/config/lessonStudyLinks';
import "./style/FlashCardCarousel.css";

const FlashCardCarousel = () => {
  const location = useLocation();
  const back = getFlashcardHubBackLink(location.search);
  const [currentIndex, setCurrentIndex] = useState(0);
  const flashCardsData = [
    {
      question: 'What does the power of the denominator in the transfer function represent?',
      answer: 'It determines the order of the system.',
    },
    {
      question: 'How is the Type of a system determined?',
      answer: 'By the number of integrator poles (poles at the origin).',
    },
    {
      question: 'What does the natural frequency (ωn) represent?',
      answer: 'The inherent oscillation speed of the system in the absence of damping.',
    },
    {
      question: 'What role does the damping ratio (ζ) play in the transient response?',
      answer: 'It determines the size of oscillation and overshoot; the larger ζ is, the smaller the oscillation.',
    },
    {
      question: 'What is the role of dominant poles in the time response, and why do we usually focus only on them?',
      answer: 'Dominant poles determine the overall transient behavior (speed, oscillation, damping).',
    },
  ];
  const totalCards = flashCardsData.length;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevCard();
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextCard();
      }
      if (e.key === ' ') {
        e.preventDefault();
        flipCurrentCard();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex]);

  const nextCard = () => {
    setCurrentIndex((prev) => (prev + 1) % totalCards);
  };

  const prevCard = () => {
    setCurrentIndex((prev) => (prev - 1 + totalCards) % totalCards);
  };

  const goToCard = (index) => {
    setCurrentIndex(index);
  };

  const flipCurrentCard = () => {
    const currentCard = document.querySelector(`.flash-card-container[data-index="${currentIndex}"] .flash-card`);
    if (currentCard) currentCard.classList.toggle('flipped');
  };

  const getCardPosition = (cardIndex) => {
    const diff = cardIndex - currentIndex;
    const halfTotal = Math.floor(totalCards / 2);
    let normalizedDiff = diff;
    if (Math.abs(diff) > halfTotal) {
      normalizedDiff = diff > 0 ? diff - totalCards : diff + totalCards;
    }
    if (normalizedDiff === 0) return 'center';
    if (normalizedDiff === 1) return 'right';
    if (normalizedDiff === -1) return 'left';
    return 'hidden'; /* Hide cards beyond left and right */
  };

  return (
    <>
      {/* Back Button */}
      <div style={{ position: 'fixed', top: '20px', left: '20px', zIndex: 1000 }}>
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
            fontFamily: "'Poppins', sans-serif",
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

      {/* Title Section */}
      <div className="title-container">
        <h1 className="main-title">Control System Flashcards</h1>
        <p className="subtitle">Explore key concepts with interactive flashcards</p>
      </div>

      {/* Carousel Container */}
      <div className="carousel-container flashcards-scale">
        {/* Card Counter */}
        <div className="card-counter">
          Card <span>{currentIndex + 1}</span> of <span>{totalCards}</span>
        </div>

        {/* Navigation Buttons */}
        <button className="navigation nav-left" onClick={prevCard}>‹</button>
        <button className="navigation nav-right" onClick={nextCard}>›</button>

        {/* Cards Wrapper */}
        <div className="cards-wrapper">
          {flashCardsData.map((cardData, index) => (
            <div key={index} className={`flash-card-container ${getCardPosition(index)}`} data-index={index}>
              <div
                className="flash-card"
                onMouseEnter={() => {
                  const cardFront = document.querySelector(
                    `.flash-card-container[data-index="${index}"] .flash-card-front`
                  );
                  if (cardFront && getCardPosition(index) === 'center') {
                    cardFront.classList.add('hovered');
                  }
                }}
                onMouseLeave={() => {
                  const cardFront = document.querySelector(
                    `.flash-card-container[data-index="${index}"] .flash-card-front`
                  );
                  if (cardFront) {
                    cardFront.classList.remove('hovered');
                  }
                }}
                onClick={() => {
                  if (getCardPosition(index) === 'center') {
                    flipCurrentCard();
                  }
                }}
              >
                <div className="flash-card-face flash-card-front">
                  <p>{cardData.question}</p>
                </div>
                <div className="flash-card-face flash-card-back">
                  <p>{cardData.answer}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Indicators */}
        <div className="card-indicator">
          {flashCardsData.map((_, index) => (
            <div
              key={index}
              className={`indicator-dot ${index === currentIndex ? 'active' : ''}`}
              onClick={() => goToCard(index)}
            ></div>
          ))}
        </div>
      </div>
    </>
  );
};

export default FlashCardCarousel;