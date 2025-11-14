// frontend/src/components/layout/Home.jsx

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import axios from 'axios';

import flashIcon from '../../assets/static/flash1.png';
import controllerIcon from '../../assets/static/controller_solver.svg';
import bookIcon from '../../assets/static/book.svg';
import feedbackIcon from '../../assets/static/feedback.png';
import searchIcon from '../../assets/static/icons-search.png';
import logoutIcon from '../../assets/static/logout.png';
import helpIcon from '../../assets/static/help.png';

const Home = () => {
  const navigate = useNavigate();
  const cardsRef = useRef([]);

  const [isHelpActive, setIsHelpActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResponse, setSearchResponse] = useState(null);

  const [showJourney, setShowJourney] = useState(false);
  const [showJourneyKey, setShowJourneyKey] = useState(false); // دکمه‌ی شناور Journey

  // شروع Journey
  const beginJourney = () => {
    setShowJourney(false);
    navigate('/learning', { replace: true });
  };

  // بستن پاپ‌آپ بدون رفتن به Journey
  const skipJourney = () => setShowJourney(false);

  // Help Tour Steps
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
        'By selecting this menu, you will access educational content in five different modes: following a guided learning procedure, browsing the question bank, taking quizzes, watching educational videos, or reading notes and written materials only.',
      position: 'right',
    },
    {
      targetSelector: '.chatbot-floating-icon',
      title: 'Floating Chat Bot',
      description:
        'This floating icon represents the chat bot. You can drag it around the screen. Click on it to open the chat window where you can ask questions related to get assistance with the application.',
      position: 'right',
    },
    {
      targetSelector: '.bottom-icon-logout',
      title: 'Logout',
      description: 'Click to log out from the application.',
      position: 'right',
    },
    {
      targetSelector: '.bottom-icon-feedback',
      title: 'Feedback',
      description: 'Click to submit your feedback about the app.',
      position: 'right',
    },
    {
      targetSelector: '.bottom-icon-search',
      title: 'Course Search',
      description: 'Search for courses by typing what you want to learn.',
      position: 'right',
    },
  ];

  const getTargetElement = (stepIndex) => {
    const step = helpSteps[stepIndex];
    if (step.targetIndex !== undefined) return cardsRef.current[step.targetIndex];
    if (step.targetSelector) return document.querySelector(step.targetSelector);
    return null;
  };

  useEffect(() => {
    const token = localStorage.getItem('token');

    if (token) {
      setShowJourneyKey(true);

      const today = new Date().toISOString().slice(0, 10);
      const stored = localStorage.getItem('journeyPopupMeta');
      let meta = stored ? JSON.parse(stored) : { date: today, count: 0 };

      if (meta.date !== today) {
        meta = { date: today, count: 0 };
      }

      if (meta.count < 3) {
        setShowJourney(true);
        meta.count += 1;
        localStorage.setItem('journeyPopupMeta', JSON.stringify(meta));
      } else {
        setShowJourney(false);
      }
    } else {
      setShowJourney(false);
      setShowJourneyKey(false);
    }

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
    if (isHelpActive) {
      const targetEl = getTargetElement(currentStep);
      document
        .querySelectorAll('.highlighted')
        .forEach((el) => el.classList.remove('highlighted'));
      if (targetEl) targetEl.classList.add('highlighted');
    } else {
      document
        .querySelectorAll('.highlighted')
        .forEach((el) => el.classList.remove('highlighted'));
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

  return (
    <div className="home-container">
      {/* Floating Journey Key (side button) */}
      {showJourneyKey && (
        <button className="journey-floating-key" onClick={beginJourney}>
          <span className="journey-icon">🚀</span>
          <div className="journey-text">
            <div className="journey-label">Guided Journey</div>
            <div className="journey-title">Continue Learning</div>
          </div>
        </button>
      )}

      {/* Journey Intro Popup (dark, English) */}
      {showJourney && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'grid',
            placeItems: 'center',
            backdropFilter: 'blur(6px)',
            background: 'rgba(0,0,0,0.55)',
          }}
        >
          <div
            style={{
              width: 'min(560px, 92vw)',
              borderRadius: 16,
              border: '1px solid rgba(255,255,255,0.08)',
              boxShadow: '0 10px 40px rgba(0,0,0,0.4)',
              background:
                'radial-gradient(120% 120% at 0% 0%, rgba(56,189,248,0.10) 0%, rgba(168,85,247,0.10) 30%, rgba(24,24,27,0.96) 100%)',
              color: '#fff',
              padding: 24,
            }}
          >
            <div
              style={{
                fontSize: 12,
                letterSpacing: 1,
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.65)',
                marginBottom: 8,
              }}
            >
              Delta • Guided Learning
            </div>

            <h2 style={{ fontSize: 28, fontWeight: 650, margin: 0 }}>
              Ready For A Delicious Learning Journey?
            </h2>

            <p
              style={{
                marginTop: 10,
                marginBottom: 16,
                color: 'rgba(255, 255, 255, 0.96)',
                lineHeight: 1.6,
              }}
            >
              Explore Control Systems the smart way: videos, quizzes,
              flashcards, and a personalized LLM Agent whenever you’re
              stuck. Click below to begin your guided path.
            </p>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button
                onClick={skipJourney}
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'transparent',
                  border: '1px solid rgba(255,255,255,0.18)',
                  color: '#d1d5db',
                }}
              >
                Maybe later
              </button>

              <button
                onClick={beginJourney}
                style={{
                  padding: '10px 16px',
                  borderRadius: 12,
                  background: 'linear-gradient(90deg, #22d3ee, #a78bfa)',
                  color: '#0b0b0b',
                  fontWeight: 600,
                  border: 'none',
                }}
              >
                Begin the Journey 🚀
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Icons Bar (Help, Search, Feedback) */}
      <div className="bottom-icons-bar">
        <button className="bottom-icon bottom-icon-help" onClick={startHelp}>
          <img src={helpIcon} alt="Help" className="bottom-icon-img" />
          <span className="hover-text">Help Tour</span>
        </button>

        <div className="search-wrapper">
          <button className="bottom-icon bottom-icon-search" onClick={toggleSearch}>
            <img src={searchIcon} alt="Search" className="bottom-icon-img" />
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
                      onClick={() =>
                        navigate(`/education/course/${searchResponse.slug}`)
                      }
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

        <div
          className="bottom-icon bottom-icon-feedback"
          role="button"
          tabIndex={0}
          aria-label="Give Feedback"
          onClick={() => navigate('/feedback')}
          onKeyDown={(e) =>
            (e.key === 'Enter' || e.key === ' ') && navigate('/feedback')
          }
        >
          <img src={feedbackIcon} alt="Feedback" className="bottom-icon-img" />
          <span className="hover-text">Feedback</span>
        </div>
      </div>

      {/* Separate Logout Icon */}
      <button className="bottom-icon bottom-icon-logout" onClick={handleLogout}>
        <img src={logoutIcon} alt="Logout" className="bottom-icon-img" />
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

      {/* Help Tour Tooltip */}
      {isHelpActive &&
        (() => {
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
            if (top + tooltipHeight > window.innerHeight)
              style.top = `${window.innerHeight - tooltipHeight}px`;
          }
          if (style.left !== undefined) {
            const left = parseFloat(style.left);
            if (left < 0) style.left = '0px';
            if (left + tooltipWidth > window.innerWidth)
              style.left = `${window.innerWidth - tooltipWidth}px`;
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
