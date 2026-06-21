// frontend/src/components/layout/DailyQuestion/DailyQuestion.jsx

import React, { useEffect, useState } from 'react';
import fetchInstance from '../../../api/fetchInstance';
import {
  DAILY_EMPTY_MESSAGE,
  markQuestionAsAnswered as markAnsweredInStorage,
  markQuestionAsSeen as markSeenInStorage,
  resolveDailyQuestions,
} from './dailyQuestionService';
import './style/DailyQuestion.css';

const DailyQuestion = ({ isOpen, onClose, onScoreUpdate }) => {
  const [animate, setAnimate] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [initialQuestionCount, setInitialQuestionCount] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [totalScore, setTotalScore] = useState(0);
  const [loading, setLoading] = useState(true);
  const [emptyMessage, setEmptyMessage] = useState(DAILY_EMPTY_MESSAGE);

  const fetchQuestions = async () => {
    const storedUsername = localStorage.getItem('username') || '';
    try {
      const { questions: dailyQuestions, emptyMessage: resolvedMessage } =
        await resolveDailyQuestions(storedUsername);

      setEmptyMessage(resolvedMessage);
      setQuestions(dailyQuestions);
      setInitialQuestionCount(dailyQuestions.length);
    } catch (error) {
      console.error('Failed to fetch questions:', error);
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
      setEmptyMessage(DAILY_EMPTY_MESSAGE);
      setCurrentQuestionIndex(0);
      setSelectedAnswer(null);
      setShowResult(false);
      setTotalScore(0);
      setInitialQuestionCount(0);

      fetchQuestions();
    }
  }, [isOpen]);

  // Mark all daily questions as seen when popup opens
  useEffect(() => {
    if (isOpen && questions.length > 0) {
      questions.forEach(question => {
        markSeenInStorage(localStorage.getItem('username'), question.id);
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
    markAnsweredInStorage(localStorage.getItem('username'), currentQuestion.id);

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
    markSeenInStorage(localStorage.getItem('username'), questions[currentQuestionIndex].id);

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
                <p>{emptyMessage}</p>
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
