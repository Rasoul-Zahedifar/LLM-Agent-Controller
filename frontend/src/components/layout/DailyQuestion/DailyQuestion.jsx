// frontend/src/components/layout/DailyQuestion/DailyQuestion.jsx

import React, { useEffect, useState } from 'react';
import fetchInstance from '../../../api/fetchInstance';
import './style/DailyQuestion.css';

const DailyQuestion = ({ isOpen, onClose, username, onScoreUpdate }) => {
  const [animate, setAnimate] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [initialQuestionCount, setInitialQuestionCount] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [totalScore, setTotalScore] = useState(0);
  const [loading, setLoading] = useState(true);

  // Get unlocked categories (first lesson is always unlocked)
  const getUnlockedCategories = () => {
    // For now, only ackermann is unlocked (first lesson)
    // Later this can be expanded based on user's journey progress
    return ['ackermann'];
  };

  // Get answered question IDs from localStorage
  const getAnsweredQuestionIds = () => {
    const storedUsername = localStorage.getItem('username');
    if (!storedUsername) return [];
    const answered = localStorage.getItem(`answered_questions_${storedUsername}`);
    return answered ? JSON.parse(answered) : [];
  };

  // Get seen question IDs from localStorage (questions user has seen but not answered)
  const getSeenQuestionIds = () => {
    const storedUsername = localStorage.getItem('username');
    if (!storedUsername) return [];
    const seen = localStorage.getItem(`seen_questions_${storedUsername}`);
    return seen ? JSON.parse(seen) : [];
  };

  // Mark question as answered
  const markQuestionAsAnswered = (questionId) => {
    const storedUsername = localStorage.getItem('username');
    if (!storedUsername) return;
    const answered = getAnsweredQuestionIds();
    if (!answered.includes(questionId)) {
      answered.push(questionId);
      localStorage.setItem(`answered_questions_${storedUsername}`, JSON.stringify(answered));
    }
    // Also remove from seen questions if it was there
    const seen = getSeenQuestionIds();
    const updatedSeen = seen.filter(id => id !== questionId);
    if (updatedSeen.length !== seen.length) {
      localStorage.setItem(`seen_questions_${storedUsername}`, JSON.stringify(updatedSeen));
    }
  };

  // Get daily questions from localStorage
  const getDailyQuestions = () => {
    const storedUsername = localStorage.getItem('username');
    if (!storedUsername) return [];
    const today = new Date().toDateString();
    const dailyQuestions = localStorage.getItem(`daily_questions_${storedUsername}_${today}`);
    return dailyQuestions ? JSON.parse(dailyQuestions) : [];
  };

  // Set daily questions in localStorage
  const setDailyQuestions = (questions) => {
    const storedUsername = localStorage.getItem('username');
    if (!storedUsername) return;
    const today = new Date().toDateString();
    localStorage.setItem(`daily_questions_${storedUsername}_${today}`, JSON.stringify(questions));
  };

  // Mark question as seen (but not answered)
  const markQuestionAsSeen = (questionId) => {
    const storedUsername = localStorage.getItem('username');
    if (!storedUsername) return;
    const seen = getSeenQuestionIds();
    if (!seen.includes(questionId)) {
      seen.push(questionId);
      localStorage.setItem(`seen_questions_${storedUsername}`, JSON.stringify(seen));
    }
  };

  // Fetch and filter questions from unlocked categories
  const fetchQuestions = async () => {
    try {
      // Check if we already have daily questions for today
      let dailyQuestions = getDailyQuestions();

      if (dailyQuestions.length === 0) {
        // No daily questions yet, select 2 random questions
        const response = await fetch('/content/question-bank.json');
        const data = await response.json();

        const unlockedCategories = getUnlockedCategories();
        const answeredIds = getAnsweredQuestionIds();

        // Filter: unlocked categories AND not answered
        const availableQuestions = data.questions.filter(q =>
          unlockedCategories.includes(q.category) && !answeredIds.includes(q.id)
        );

        // Shuffle and select 2 questions
        const shuffled = [...availableQuestions].sort(() => 0.5 - Math.random());
        dailyQuestions = shuffled.slice(0, 2);

        // Save daily questions
        setDailyQuestions(dailyQuestions);
      } else {
        // We have daily questions, but filter out answered ones
        const answeredIds = getAnsweredQuestionIds();
        dailyQuestions = dailyQuestions.filter(q => !answeredIds.includes(q.id));
      }

      setQuestions(dailyQuestions);
      setInitialQuestionCount(dailyQuestions.length);
    } catch (error) {
      console.error('Failed to fetch questions:', error);
      // Fallback to empty questions
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      // Trigger animation after a brief delay
      const timer = setTimeout(() => setAnimate(true), 100);
      return () => clearTimeout(timer);
    } else {
      setAnimate(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      setCurrentQuestionIndex(0);
      setSelectedAnswer(null);
      setShowResult(false);
      setTotalScore(0);
      setInitialQuestionCount(0);

      // Clear seen questions and daily questions if it's a new day
      const storedUsername = localStorage.getItem('username');
      if (storedUsername) {
        const today = new Date().toDateString();
        const lastSeenDate = localStorage.getItem(`last_seen_date_${storedUsername}`);
        if (lastSeenDate !== today) {
          localStorage.removeItem(`seen_questions_${storedUsername}`);
          // Remove old daily questions
          const yesterday = new Date(Date.now() - 86400000).toDateString();
          localStorage.removeItem(`daily_questions_${storedUsername}_${yesterday}`);
          localStorage.setItem(`last_seen_date_${storedUsername}`, today);
        }
      }

      fetchQuestions();
    }
  }, [isOpen]);

  // Mark all daily questions as seen when popup opens
  useEffect(() => {
    if (isOpen && questions.length > 0) {
      questions.forEach(question => {
        markQuestionAsSeen(question.id);
      });
    }
  }, [isOpen, questions]);

  // Refresh unanswered count when popup closes
  useEffect(() => {
    if (!isOpen) {
      // Trigger a custom event to refresh badge count
      window.dispatchEvent(new CustomEvent('dailyQuestionClosed'));
    }
  }, [isOpen]);

  const handleAnswerSelect = (answerIndex) => {
    if (showResult) return;
    setSelectedAnswer(answerIndex);
  };

  const handleSubmitAnswer = async () => {
    if (selectedAnswer === null || showResult) return;

    const currentQuestion = questions[currentQuestionIndex];
    const isCorrect = selectedAnswer === currentQuestion.correct_answer; // Already 0-based

    setShowResult(true);

    // Mark question as answered (whether correct or incorrect)
    markQuestionAsAnswered(currentQuestion.id);

    if (isCorrect) {
      const earnedScore = currentQuestion.score;
      setTotalScore(prev => prev + earnedScore);
      
      // Update user score via API
      try {
        await fetchInstance('/api/grade/save-answers', 'POST', {
          answers: [{
            course_slug: currentQuestion.category,
            question_id: currentQuestion.id,
            user_answer: selectedAnswer,
            correct_answer: currentQuestion.correct_answer,
            score: earnedScore
          }]
        });
        
        // Refresh user score display
        if (onScoreUpdate) {
          setTimeout(() => onScoreUpdate(), 300);
        }
      } catch (error) {
        console.error('Failed to update user score:', error);
      }
    }

    // Remove answered question from list immediately after showing result
    setTimeout(() => {
      // Remove the answered question from the list
      setQuestions(prev => {
        const newQuestions = prev.filter((q, idx) => idx !== currentQuestionIndex);
        
        // Trigger badge refresh
        window.dispatchEvent(new CustomEvent('dailyQuestionAnswered'));
        
        // If there are more questions, move to next one
        if (newQuestions.length > 0) {
          // Reset to first question (index 0) since we removed one
          setCurrentQuestionIndex(0);
          setSelectedAnswer(null);
          setShowResult(false);
        } else {
          // This was the last question, close after a delay
          setTimeout(() => {
            handleFinish();
          }, 1500);
        }
        
        return newQuestions;
      });
    }, 1500);
  };

  const handleSkipQuestion = () => {
    // Mark question as seen (but not answered) so it stays for today
    markQuestionAsSeen(questions[currentQuestionIndex].id);

    // Move to next question instead of removing it
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setSelectedAnswer(null);
      setShowResult(false);
    } else {
      // If it's the last question, finish the quiz
      handleFinish();
    }
  };

  const handleFinish = () => {
    onClose();
  };

  if (!isOpen) return null;

  if (loading) {
    return (
      <div className={`daily-question-overlay ${animate ? 'show' : ''}`}>
        <div className={`daily-question-popup ${animate ? 'animate' : ''}`}>
          <div className="daily-question-content">
            <div className="daily-question-loading">
              <div className="loading-spinner"></div>
              <p>Loading questions...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    if (!loading) {
      return (
        <div className={`daily-question-overlay ${animate ? 'show' : ''}`}>
          <div className={`daily-question-popup ${animate ? 'animate' : ''}`}>
            <div className="daily-question-content">
              <div className="daily-question-error">
                <p>No questions available at the moment.</p>
                <button className="daily-question-skip" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return null;
  }

  const currentQuestion = questions[currentQuestionIndex];
  if (!currentQuestion) {
    return null;
  }

  // Calculate progress: current question index + 1 out of total questions shown
  const currentQuestionNumber = currentQuestionIndex + 1;
  const progress = questions.length > 0 ? (currentQuestionNumber / questions.length) * 100 : 100;

  return (
    <div className={`daily-question-overlay ${animate ? 'show' : ''}`}>
      <div className={`daily-question-popup ${animate ? 'animate' : ''}`}>
        <div className="daily-question-header">
          <h2>Daily Question</h2>
          <button className="daily-question-close" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Progress bar */}
        <div className="daily-question-progress">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress}%` }}></div>
          </div>
          <span className="progress-text">
            {currentQuestionNumber} of {initialQuestionCount}
          </span>
        </div>

        <div className="daily-question-content">

          {/* Question */}
          <div className="daily-question-question">
            <div className="question-header-row">
              <h4>Question {currentQuestionNumber}</h4>
              <span className="question-score-badge">{currentQuestion.score} pts</span>
            </div>
            <p>{currentQuestion.question}</p>
          </div>

          {/* Answer Options */}
          <div className="daily-question-options">
            {currentQuestion.options.map((option, index) => {
              let optionClass = 'option-button';
              if (showResult) {
                if (index === currentQuestion.correct_answer) {
                  optionClass += ' correct';
                } else if (index === selectedAnswer) {
                  optionClass += ' incorrect';
                }
              } else if (selectedAnswer === index) {
                optionClass += ' selected';
              }

              return (
                <button
                  key={index}
                  className={optionClass}
                  onClick={() => handleAnswerSelect(index)}
                  disabled={showResult}
                >
                  <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                  <span className="option-text">{option}</span>
                  {showResult && index === currentQuestion.correct_answer && (
                    <span className="correct-indicator">✓</span>
                  )}
                  {showResult && index === selectedAnswer && index !== currentQuestion.correct_answer && (
                    <span className="incorrect-indicator">✗</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Result */}
          {showResult && (
            <div className="daily-question-result">
              <div className={`result-message ${selectedAnswer === currentQuestion.correct_answer ? 'correct' : 'incorrect'}`}>
                {selectedAnswer === currentQuestion.correct_answer ? (
                  <>
                    <span className="result-icon">✅</span>
                    <span>Correct! +{currentQuestion.score} points</span>
                  </>
                ) : (
                  <>
                    <span className="result-icon">❌</span>
                    <span>Incorrect. The correct answer was {String.fromCharCode(65 + currentQuestion.correct_answer)}</span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="daily-question-actions">
          {showResult ? (
            questions.length === 0 ? (
              <div className="final-score">
                <h4>Quiz Complete!</h4>
                <p>Total Score: {totalScore} points</p>
                <button className="daily-question-finish" onClick={handleFinish}>
                  Finish
                </button>
              </div>
            ) : (
              <div className="auto-next-message">
                <p>Moving to next question...</p>
              </div>
            )
          ) : (
            <>
              <button className="daily-question-skip" onClick={handleSkipQuestion}>
                Skip Question
              </button>
              <button
                className="daily-question-submit"
                onClick={handleSubmitAnswer}
                disabled={selectedAnswer === null}
              >
                Submit Answer
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default DailyQuestion;