// frontend/src/components/layout/Home.jsx

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import flashIcon from '../../assets/static/flash1.png';
import controllerIcon from '../../assets/static/controller_solver.svg';
import bookIcon from '../../assets/static/book.svg';

const Home = () => {
  const navigate = useNavigate();
  const cardsRef = useRef([]);
  const [isHelpActive, setIsHelpActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

const helpSteps = [
  {
    targetIndex: 0,
    title: 'Flash Card',
    description:
      'In this section, you enter a menu where you can choose between different topics. By selecting a topic, you will be taken to a page containing flashcards that explain that subject. This way, you can review your desired topic effectively and strengthen your skills.',
    position: 'right',
  },
  {
    targetIndex: 1,
    title: 'LLM-Agent-Controller',
    description:
      'In this section, you have a great teacher who can help you solve problems. You can either work through questions step by step together or simply ask your own questions and get the final solution directly.',
    position: 'left',
  },
  {
    targetIndex: 2,
    title: 'Education',
    description:
      'By selecting this menu, you will access educational content in five different modes: following a guided learning procedure, browsing the question bank, taking quizzes only, watching educational videos only, or reading notes and written materials only.',
    position: 'right',
  },
];

useEffect(() => {
    const cards = cardsRef.current.filter(Boolean);
    const listeners = [];
    const intervals = [];

    cards.forEach((card) => {
      const handleClick = () => {
        if (isHelpActive) return; // Disable clicks during help tour
        cards.forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        const text = card.querySelector('p').textContent;
        if (text === 'Flash Card') {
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
        if (!isHelpActive) {
          card.classList.add('animate-text');
          setTimeout(() => {
            card.classList.remove('animate-text');
          }, 1200); // Animation duration
        }
      }, 3000); // Every 3 seconds

      intervals.push(interval);
    });

    return () => {
      listeners.forEach((fn) => fn());
      intervals.forEach(clearInterval);
    };
  }, [navigate, isHelpActive]);

  useEffect(() => {
    if (isHelpActive) {
      cardsRef.current.forEach((card, index) => {
        if (card) {
          if (index === helpSteps[currentStep].targetIndex) {
            card.classList.add('highlighted');
          } else {
            card.classList.remove('highlighted');
          }
        }
      });
    } else {
      cardsRef.current.forEach((card) => {
        if (card) {
          card.classList.remove('highlighted');
        }
      });
    }
  }, [isHelpActive, currentStep]);

  const startHelp = () => {
    setIsHelpActive(true);
    setCurrentStep(0);
  };

  const nextStep = () => {
    if (currentStep < helpSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      endHelp();
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const skipHelp = () => {
    endHelp();
  };

  const endHelp = () => {
    setIsHelpActive(false);
    setCurrentStep(0);
  };

  return (
    <div className="home-container">
      <button className="help-button" onClick={startHelp}>
        ?
        <span className="hover-text">Help Tour</span>
      </button>
      <div className={`card-container ${isHelpActive ? 'help-active' : ''}`}>
        <div className="card flash" ref={(el) => (cardsRef.current[0] = el)}>
          <img src={flashIcon} alt="Flash Icon" className="card-icon" />
          <p className="card-text">Flash Card</p>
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

      {isHelpActive && (
        <div className="help-overlay">
          <div
            className={`help-tooltip ${helpSteps[currentStep].position}`}
            style={{
              top: `${cardsRef.current[helpSteps[currentStep].targetIndex]?.getBoundingClientRect().top - 100}px`,
              left: helpSteps[currentStep].position === 'right'
                ? `${cardsRef.current[helpSteps[currentStep].targetIndex]?.getBoundingClientRect().right + 20}px`
                : 'auto',
              right: helpSteps[currentStep].position === 'left'
                ? `${window.innerWidth - cardsRef.current[helpSteps[currentStep].targetIndex]?.getBoundingClientRect().left + 20}px`
                : 'auto',
              zIndex: 1002, // Ensure tooltip is above cards
            }}
          >
            <h3>{helpSteps[currentStep].title}</h3>
            <p>{helpSteps[currentStep].description}</p>
            <div className="spiral-arrow"></div>
            <div className="help-controls">
              <button onClick={prevStep} disabled={currentStep === 0}>Back</button>
              <button onClick={nextStep}>{currentStep === helpSteps.length - 1 ? 'Finish' : 'Next'}</button>
              <button onClick={skipHelp}>Skip</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;