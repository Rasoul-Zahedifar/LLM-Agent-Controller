// frontend/src/components/layout/DailyQuestion/DailyQuestion.jsx

import React, { useEffect, useState } from 'react';
import fetchInstance from '../../../api/fetchInstance';
import { API_BASE_URL } from '../../../constants/api.constants';
import {
  buildLocksFromQuizScores,
  fetchJourneyLessons,
  isLessonActive,
} from '../DeltaLearningPath/config/lessonConfig';
import './style/DailyQuestion.css';

/** Same key as DeltaLearningShell — last lesson/section the user had open in Journey. */
const JOURNEY_LAST_VIEW_KEY = 'dlp_journey_last_view_v1';

const DAILY_EMPTY_MESSAGE = 'No daily questions are available for your unlocked Journey lessons yet.';
const DAILY_DONE_MESSAGE = "You've completed today's daily questions.";

function readJourneyLastViewLessonId() {
  try {
    const raw = sessionStorage.getItem(JOURNEY_LAST_VIEW_KEY) || '';
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const lessonId = String(parsed?.lessonId || '').trim();
    return lessonId || null;
  } catch {
    return null;
  }
}

const shuffleCopy = (arr) => [...arr].sort(() => 0.5 - Math.random());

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

  /**
   * Match DeltaLearningShell: derive locks from quiz_scores. Unlocked lessons (newest-first)
   * are in preferredCategoryOrder. Focus lesson = Journey last-view if still unlocked, else
   * the newest unlocked lesson. With 2+ unlocked lessons, daily set is 3 questions (2 from
   * focus, 1 from any other unlocked lesson); with only one unlocked lesson, 2 from that lesson.
   */
  const getDailyQuestionContext = async () => {
    let lessons = [];
    try {
      lessons = await fetchJourneyLessons();
    } catch (error) {
      console.error('Failed to load journey lessons for daily questions:', error);
      return {
        unlockedIds: new Set(),
        preferredCategoryOrder: [],
        focusLessonId: null,
        previousLessonIds: [],
        dailyTargetCount: 0,
      };
    }

    const activeOrdered = lessons.filter(isLessonActive);
    if (activeOrdered.length === 0) {
      return {
        unlockedIds: new Set(),
        preferredCategoryOrder: [],
        focusLessonId: null,
        previousLessonIds: [],
        dailyTargetCount: 0,
      };
    }

    let quizScores = {};
    try {
      const progress = await fetchInstance('/api/journey/progress');
      quizScores = progress?.quiz_scores || {};
    } catch (error) {
      console.error('Failed to load journey progress for daily questions:', error);
    }

    const computedLocks = buildLocksFromQuizScores(lessons, quizScores);
    const unlockedIds = new Set(
      activeOrdered.filter((lesson) => computedLocks[lesson.id] === false).map((l) => l.id)
    );

    const preferredCategoryOrder = [];
    for (let i = activeOrdered.length - 1; i >= 0; i -= 1) {
      const id = activeOrdered[i].id;
      if (computedLocks[id] === false) {
        preferredCategoryOrder.push(id);
      }
    }

    if (preferredCategoryOrder.length === 0) {
      const fallbackId = activeOrdered[0].id;
      preferredCategoryOrder.push(fallbackId);
      unlockedIds.add(fallbackId);
    }

    const lastOpened = readJourneyLastViewLessonId();
    const primaryFallback = preferredCategoryOrder[0];
    const focusLessonId =
      lastOpened && unlockedIds.has(lastOpened) ? lastOpened : primaryFallback;

    const previousLessonIds = preferredCategoryOrder.filter((id) => id !== focusLessonId);
    const dailyTargetCount = previousLessonIds.length > 0 ? 3 : 2;

    return {
      unlockedIds,
      preferredCategoryOrder,
      focusLessonId,
      previousLessonIds,
      dailyTargetCount,
    };
  };

  /**
   * Pick daily questions: `dailyTargetCount` is 2 (only first lesson unlocked) or 3 (2 from
   * focus lesson + 1 from another unlocked lesson).
   */
  const pickDailyQuestionSet = (
    questionList,
    answeredIds,
    focusLessonId,
    previousLessonIds,
    dailyTargetCount
  ) => {
    if (!focusLessonId || !dailyTargetCount) return [];

    const notAnswered = (q) => !answeredIds.includes(q.id);
    const focusPool = questionList.filter((q) => q.category === focusLessonId && notAnswered(q));

    if (dailyTargetCount === 2) {
      const picked = shuffleCopy(focusPool).slice(0, 2);
      return picked.length === 2 ? picked : [];
    }

    const twoFromFocus = shuffleCopy(focusPool).slice(0, 2);
    if (twoFromFocus.length < 2) return [];

    const used = new Set(twoFromFocus.map((q) => q.id));
    const prevPool = questionList.filter(
      (q) => previousLessonIds.includes(q.category) && notAnswered(q) && !used.has(q.id)
    );
    const oneFromPrev = shuffleCopy(prevPool).slice(0, 1);
    if (oneFromPrev.length < 1) return [];

    return [...twoFromFocus, ...oneFromPrev];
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
      const [
        response,
        {
          unlockedIds,
          focusLessonId,
          previousLessonIds,
          dailyTargetCount,
        },
      ] = await Promise.all([
        fetch(`${API_BASE_URL}/api/education/daily-question-bank`),
        getDailyQuestionContext(),
      ]);
      if (!response.ok) {
        throw new Error('Failed to load question bank');
      }
      const data = await response.json();
      const answeredIds = getAnsweredQuestionIds();
      const questionList = Array.isArray(data?.questions) ? data.questions : [];

      if (unlockedIds.size === 0 || !focusLessonId || dailyTargetCount < 2) {
        setDailyQuestions([]);
        setQuestions([]);
        setInitialQuestionCount(0);
        setEmptyMessage(DAILY_EMPTY_MESSAGE);
        return;
      }

      const freshPick = pickDailyQuestionSet(
        questionList,
        answeredIds,
        focusLessonId,
        previousLessonIds,
        dailyTargetCount
      );

      // Check if we already have daily questions for today
      let dailyQuestions = getDailyQuestions();
      const hasInvalidCachedQuestion =
        dailyQuestions.length > 0 &&
        dailyQuestions.some((q) => !unlockedIds.has(q.category));

      const cacheCountMismatch = dailyQuestions.length !== dailyTargetCount;

      if (cacheCountMismatch || hasInvalidCachedQuestion) {
        if (freshPick.length < dailyTargetCount) {
          setDailyQuestions([]);
          setQuestions([]);
          setInitialQuestionCount(0);
          setEmptyMessage(DAILY_EMPTY_MESSAGE);
          return;
        }

        dailyQuestions = freshPick;
        setDailyQuestions(dailyQuestions);
      } else {
        // We have daily questions, but filter out answered ones
        dailyQuestions = dailyQuestions.filter((q) => !answeredIds.includes(q.id));
        if (dailyQuestions.length === 0) {
          setEmptyMessage(DAILY_DONE_MESSAGE);
        }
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
      setEmptyMessage(DAILY_EMPTY_MESSAGE);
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
