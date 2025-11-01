// frontend/src/components/layout/Home.jsx

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import flashIcon from '../../assets/static/flash1.png';
import controllerIcon from '../../assets/static/controller_solver.svg';
import bookIcon from '../../assets/static/book.svg';
import feedbackIcon from '../../assets/static/feedback.png';
import searchIcon from '../../assets/static/icons-search.png';
import axios from 'axios';

const Home = () => {
  const navigate = useNavigate();
  const cardsRef = useRef([]);
  const [isHelpActive, setIsHelpActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResponse, setSearchResponse] = useState(null);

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
      targetSelector: '.feedback-floating-icon',
      title: 'Floating Feedback Icon',
      description:
        'This floating icon allows you to provide feedback on the application. Click on it to open the feedback form where you can share your thoughts.',
      position: 'right',
    },
    {
      targetSelector: '.search-button',
      title: 'Course Search',
      description:
        'Click this button to search for courses. Type what you want to learn, and we\'ll guide you to the right course or suggest similar ones.',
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
      cardsRef.current.forEach((card) => {
        if (card) card.classList.remove('highlighted');
      });
      const chatBotIcons = document.querySelectorAll('.chatbot-floating-icon');
      chatBotIcons.forEach((el) => el.classList.remove('highlighted'));
      const feedbackIcons = document.querySelectorAll('.feedback-floating-icon');
      feedbackIcons.forEach((el) => el.classList.remove('highlighted'));
      const searchButton = document.querySelector('.search-button');
      if (searchButton) searchButton.classList.remove('highlighted');
      if (targetEl) {
        targetEl.classList.add('highlighted');
      }
    } else {
      cardsRef.current.forEach((card) => {
        if (card) card.classList.remove('highlighted');
      });
      const chatBotIcons = document.querySelectorAll('.chatbot-floating-icon');
      chatBotIcons.forEach((el) => el.classList.remove('highlighted'));
      const feedbackIcons = document.querySelectorAll('.feedback-floating-icon');
      feedbackIcons.forEach((el) => el.classList.remove('highlighted'));
      const searchButton = document.querySelector('.search-button');
      if (searchButton) searchButton.classList.remove('highlighted');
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

  const getTargetElement = (stepIndex) => {
    const step = helpSteps[stepIndex];
    if (step.targetIndex !== undefined) {
      return cardsRef.current[step.targetIndex];
    } else if (step.targetSelector) {
      return document.querySelector(step.targetSelector);
    }
    return null;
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
      const response = await axios.post('http://localhost:8000/api/course_search', { query: searchQuery });
      const data = response.data;
      setSearchResponse(data);

      if (data.match) {
        setTimeout(() => {
          navigate(`/education/course/${data.slug}`);
        }, 1500); // Delay for user to see message
      }
    } catch (error) {
      setSearchResponse({ message: 'An error occurred. Please try again.' });
    }
  };

  const handleLogout = () => {
    try {
    localStorage.removeItem('token');
    } catch (e) {
    // ignore
    }
    navigate('/login');
    };

  return (
    <div className="home-container">
      <button className="logout-button" onClick={handleLogout}>
        Logout
      </button>
      <button className="help-button" onClick={startHelp}>
        ?
        <span className="hover-text">Help Tour</span>
      </button>
      <div className="search-wrapper">
        <button className="search-button" onClick={toggleSearch}>
          <img src={searchIcon} alt="Search" style={{ width: '40px', height: '40px' }} />
          <span className="hover-text">Course Search</span>
        </button>
        {isSearchOpen && (
          <div className="search-dropdown">
            <button className="close-button" onClick={closeSearch}>×</button>
            <h2>Course Search</h2>
            <form onSubmit={handleSearchSubmit}>
              <input
                type="text"
                placeholder="What are you looking to learn?"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
              <button type="submit" className="submit-button">Search</button>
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

      {isHelpActive && (() => {
        const targetEl = getTargetElement(currentStep);
        if (!targetEl) return null;
        const rect = targetEl.getBoundingClientRect();
        const tooltipWidth = 280;
        const tooltipHeight = 200; // Approximate height, adjust if needed
        const margin = 20;
        const spaceRight = window.innerWidth - rect.right;
        const spaceLeft = rect.left;
        const spaceAbove = rect.top;
        const spaceBelow = window.innerHeight - rect.bottom;

        let effectivePosition = helpSteps[currentStep].position;
        let tooltipStyle = {
          zIndex: 1002,
        };

        // Prioritize the preferred position
        if (effectivePosition === 'right' && spaceRight >= tooltipWidth + margin) {
          tooltipStyle.top = `${rect.top + (rect.height / 2) - (tooltipHeight / 2)}px`;
          tooltipStyle.left = `${rect.right + margin}px`;
          tooltipStyle.right = 'auto';
        } else if (effectivePosition === 'left' && spaceLeft >= tooltipWidth + margin) {
          tooltipStyle.top = `${rect.top + (rect.height / 2) - (tooltipHeight / 2)}px`;
          tooltipStyle.right = `${window.innerWidth - rect.left + margin}px`;
          tooltipStyle.left = 'auto';
        } else {
          // Fallback to opposite side if preferred not available
          if (effectivePosition === 'right' && spaceLeft >= tooltipWidth + margin) {
            effectivePosition = 'left';
            tooltipStyle.top = `${rect.top + (rect.height / 2) - (tooltipHeight / 2)}px`;
            tooltipStyle.right = `${window.innerWidth - rect.left + margin}px`;
            tooltipStyle.left = 'auto';
          } else if (effectivePosition === 'left' && spaceRight >= tooltipWidth + margin) {
            effectivePosition = 'right';
            tooltipStyle.top = `${rect.top + (rect.height / 2) - (tooltipHeight / 2)}px`;
            tooltipStyle.left = `${rect.right + margin}px`;
            tooltipStyle.right = 'auto';
          } else {
            // If neither left nor right has space, try top or bottom
            if (spaceBelow >= tooltipHeight + margin) {
              effectivePosition = 'bottom';
              tooltipStyle.top = `${rect.bottom + margin}px`;
              tooltipStyle.left = `${rect.left + (rect.width / 2) - (tooltipWidth / 2)}px`;
              tooltipStyle.right = 'auto';
            } else if (spaceAbove >= tooltipHeight + margin) {
              effectivePosition = 'top';
              tooltipStyle.bottom = `${window.innerHeight - rect.top + margin}px`;
              tooltipStyle.left = `${rect.left + (rect.width / 2) - (tooltipWidth / 2)}px`;
              tooltipStyle.right = 'auto';
              tooltipStyle.top = 'auto';
            } else {
              // If no space anywhere, center it as a last resort and allow overflow if necessary
              effectivePosition = 'center';
              tooltipStyle.top = `${window.innerHeight / 2 - tooltipHeight / 2}px`;
              tooltipStyle.left = `${window.innerWidth / 2 - tooltipWidth / 2}px`;
              tooltipStyle.right = 'auto';
            }
          }
        }

        // Ensure tooltip doesn't go out of bounds
        if (effectivePosition === 'right' || effectivePosition === 'left') {
          // Clamp vertical position
          const top = parseFloat(tooltipStyle.top);
          if (top < 0) {
            tooltipStyle.top = '0px';
          } else if (top + tooltipHeight > window.innerHeight) {
            tooltipStyle.top = `${window.innerHeight - tooltipHeight}px`;
          }
        } else if (effectivePosition === 'top' || effectivePosition === 'bottom') {
          // Clamp horizontal position
          const left = parseFloat(tooltipStyle.left);
          if (left < 0) {
            tooltipStyle.left = '0px';
          } else if (left + tooltipWidth > window.innerWidth) {
            tooltipStyle.left = `${window.innerWidth - tooltipWidth}px`;
          }
        }

        return (
          <div className="help-overlay">
            <div
              className={`help-tooltip ${effectivePosition}`}
              style={tooltipStyle}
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
        );
      })()}
    </div>
  );
};

export default Home;