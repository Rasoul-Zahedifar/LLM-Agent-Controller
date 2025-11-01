// frontend/src/components/layout/Home.jsx

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode'; 
import flashIcon from '../../assets/static/flash1.png';
import controllerIcon from '../../assets/static/controller_solver.svg';
import bookIcon from '../../assets/static/book.svg';
import feedbackIcon from '../../assets/static/feedback.png';
import searchIcon from '../../assets/static/icons-search.png';
import logoutIcon from '../../assets/static/logout.png'; 

const Home = () => {
  const navigate = useNavigate();
  const cardsRef = useRef([]);
  const [isHelpActive, setIsHelpActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResponse, setSearchResponse] = useState(null);

  useEffect(() => {
    // Card click & animation logic
    const cards = cardsRef.current.filter(Boolean);
    const listeners = [];
    const intervals = [];

    cards.forEach((card) => {
      const handleClick = () => {
        if (isHelpActive) return;

        cards.forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');

        const text = card.querySelector('p').textContent;
        if (text === 'Flash Card') {
          navigate('/flashcard');
        } else if (text === 'LLM-Agent-Controller') {
          navigate('/controller');
        } else if (text === 'Education') {
          navigate('/education');
        }
      };

      card.addEventListener('click', handleClick);
      listeners.push(() => card.removeEventListener('click', handleClick));

      const interval = setInterval(() => {
        if (!isHelpActive) {
          card.classList.add('animate-text');
          setTimeout(() => card.classList.remove('animate-text'), 1200);
        }
      }, 3000);

      intervals.push(interval);
    });

    return () => {
      listeners.forEach((fn) => fn());
      intervals.forEach(clearInterval);
    };
  }, [navigate, isHelpActive]);

  // Help Tour Highlight Logic
  useEffect(() => {
    const getTargetElement = (stepIndex) => {
      const step = helpSteps[stepIndex];
      if (step.targetIndex !== undefined) {
        return cardsRef.current[step.targetIndex];
      } else if (step.targetSelector) {
        return document.querySelector(step.targetSelector);
      }
      return null;
    };

    if (isHelpActive) {
      const targetEl = getTargetElement(currentStep);
      document.querySelectorAll('.highlighted').forEach((el) => el.classList.remove('highlighted'));
      if (targetEl) targetEl.classList.add('highlighted');
    } else {
      document.querySelectorAll('.highlighted').forEach((el) => el.classList.remove('highlighted'));
    }
  }, [isHelpActive, currentStep]);

  // Help Tour Steps
  const helpSteps = [
    {
      targetIndex: 0,
      title: 'Flash Card',
      description:
        'Enter a menu to choose topics. Select one to view flashcards and review effectively.',
      position: 'right',
    },
    {
      targetIndex: 1,
      title: 'LLM-Agent-Controller',
      description:
        'Your AI teacher helps solve problems step-by-step or gives direct answers.',
      position: 'left',
    },
    {
      targetIndex: 2,
      title: 'Education',
      description:
        'Access guided learning, question bank, quizzes, videos, and notes in one place.',
      position: 'right',
    },
    {
      targetSelector: '.chatbot-floating-icon',
      title: 'Floating Chat Bot',
      description: 'Drag and click to open the AI assistant for app help.',
      position: 'right',
    },
    {
      targetSelector: '.feedback-floating-icon',
      title: 'Feedback',
      description: 'Click to submit your feedback about the app.',
      position: 'right',
    },
    {
      targetSelector: '.search-button',
      title: 'Course Search',
      description: 'Search for courses by typing what you want to learn.',
      position: 'right',
    },
  ];

  const startHelp = () => {
    setIsHelpActive(true);
    setCurrentStep(0);
  };

  const nextStep = () => {
    if (currentStep < helpSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      setIsHelpActive(false);
      setCurrentStep(0);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  const skipHelp = () => {
    setIsHelpActive(false);
    setCurrentStep(0);
  };

  const toggleSearch = () => {
    setIsSearchOpen(!isSearchOpen);
    setSearchResponse(null);
  };

  const closeSearch = () => {
    setIsSearchOpen(false);
    setSearchQuery('');
    setSearchResponse(null);
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    try {
      const response = await axios.post('http://localhost:8000/api/course_search', {
        query: searchQuery,
      });
      const data = response.data;
      setSearchResponse(data);

      if (data.match) {
        setTimeout(() => {
          navigate(`/education/course/${data.slug}`);
        }, 1500);
      }
    } catch (error) {
      setSearchResponse({ message: 'Error occurred. Please try again.' });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const getTargetElement = (stepIndex) => {
    const step = helpSteps[stepIndex];
    if (step.targetIndex !== undefined) return cardsRef.current[step.targetIndex];
    if (step.targetSelector) return document.querySelector(step.targetSelector);
    return null;
  };

  return (
    <div className="home-container">
      {/* Help Tour Button */}
      <button className="help-button" onClick={startHelp}>
        ?
        <span className="hover-text">Help Tour</span>
      </button>

      {/* Search Button & Dropdown */}
      <div className="search-wrapper">
        <button className="search-button" onClick={toggleSearch}>
          <img src={searchIcon} alt="Search" style={{ width: '40px', height: '40px' }} />
          <span className="hover-text">Course Search</span>
        </button>

        {isSearchOpen && (
          <div className="search-dropdown">
            <button className="close-button" onClick={closeSearch}>
              ×
            </button>
            <h2>Course Search</h2>
            <form onSubmit={handleSearchSubmit}>
              <input
                type="text"
                placeholder="What are you looking to learn?"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
              <button type="submit" className="submit-button">
                Search
              </button>
            </form>

            {searchResponse && (
              <div className="search-response">
                <p>{searchResponse.message}</p>
                {searchResponse.suggestion && (
                  <button
                    onClick={() => navigate(`/education/course/${searchResponse.slug}`)}
                    className="suggestion-button"
                  >
                    Go to {searchResponse.suggestion}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Logout Circle Button */}
      <button className="logout-button-circle" onClick={handleLogout}>
        <img src={logoutIcon} alt="Logout" style={{ width: '40px', height: '40px' }} />
        <span className="hover-text">Logout</span>
      </button>

      {/* Cards */}
      <div className={`card-container ${isHelpActive ? 'help-active' : ''}`}>
        <div className="card flash" ref={(el) => (cardsRef.current[0] = el)}>
          <img src={flashIcon} alt="Flash Card" className="card-icon" />
          <p className="card-text">Flash Card</p>
        </div>
        <div className="card controller" ref={(el) => (cardsRef.current[1] = el)}>
          <img src={controllerIcon} alt="Controller" className="card-icon" />
          <p className="card-text">LLM-Agent-Controller</p>
        </div>
        <div className="card education" ref={(el) => (cardsRef.current[2] = el)}>
          <img src={bookIcon} alt="Education" className="card-icon" />
          <p className="card-text">Education</p>
        </div>
      </div>

      {/* Feedback Icon */}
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

      {/* Help Tour Tooltip */}
      {isHelpActive && (() => {
        const targetEl = getTargetElement(currentStep);
        if (!targetEl) return null;

        const rect = targetEl.getBoundingClientRect();
        const tooltipWidth = 280;
        const tooltipHeight = 200;
        const margin = 20;

        const spaceRight = window.innerWidth - rect.right;
        const spaceLeft = rect.left;
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;

        let position = helpSteps[currentStep].position;
        let style = { zIndex: 1002 };

        if (position === 'right' && spaceRight >= tooltipWidth + margin) {
          style.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
          style.left = `${rect.right + margin}px`;
        } else if (position === 'left' && spaceLeft >= tooltipWidth + margin) {
          style.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
          style.right = `${window.innerWidth - rect.left + margin}px`;
        } else if (spaceBelow >= tooltipHeight + margin) {
          position = 'bottom';
          style.top = `${rect.bottom + margin}px`;
          style.left = `${rect.left + rect.width / 2 - tooltipWidth / 2}px`;
        } else if (spaceAbove >= tooltipHeight + margin) {
          position = 'top';
          style.bottom = `${window.innerHeight - rect.top + margin}px`;
          style.left = `${rect.left + rect.width / 2 - tooltipWidth / 2}px`;
        } else {
          position = 'center';
          style.top = `${window.innerHeight / 2 - tooltipHeight / 2}px`;
          style.left = `${window.innerWidth / 2 - tooltipWidth / 2}px`;
        }

        // Clamp to viewport
        if (style.top !== undefined) {
          const top = parseFloat(style.top);
          if (top < 0) style.top = '0px';
          if (top + tooltipHeight > window.innerHeight) style.top = `${window.innerHeight - tooltipHeight}px`;
        }
        if (style.left !== undefined) {
          const left = parseFloat(style.left);
          if (left < 0) style.left = '0px';
          if (left + tooltipWidth > window.innerWidth) style.left = `${window.innerWidth - tooltipWidth}px`;
        }

        return (
          <div className="help-overlay">
            <div className={`help-tooltip ${position}`} style={style}>
              <h3>{helpSteps[currentStep].title}</h3>
              <p>{helpSteps[currentStep].description}</p>
              <div className="spiral-arrow"></div>
              <div className="help-controls">
                <button onClick={prevStep} disabled={currentStep === 0}>
                  Back
                </button>
                <button onClick={nextStep}>
                  {currentStep === helpSteps.length - 1 ? 'Finish' : 'Next'}
                </button>
                <button onClick={skipHelp}>Skip</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default Home;