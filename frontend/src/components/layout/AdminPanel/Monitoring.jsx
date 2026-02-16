import React, { useState, useEffect } from 'react';
import { API_BASE_URL, LESSONS, ONBOARDING_COURSES, ALL_INTERESTS } from '../../../constants/constants';
import './style/Monitoring.css';

const Monitoring = () => {
  const [topUsers, setTopUsers] = useState([]);
  const [quizStats, setQuizStats] = useState([]);
  const [journeyLessons, setJourneyLessons] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [userLimit, setUserLimit] = useState(10);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [expandedCourses, setExpandedCourses] = useState({}); // All courses start collapsed
  const [userAnalytics, setUserAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [showAllGradeLevels, setShowAllGradeLevels] = useState(false);
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [showAllInterests, setShowAllInterests] = useState(false);

  const getAdminToken = () => localStorage.getItem('admin_token');

  // Load top users
  const loadTopUsers = async (limit = 10, offset = 0, append = false) => {
    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/monitoring/top-users?limit=${limit}&offset=${offset}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const users = await response.json();
        if (append) {
          setTopUsers(prevUsers => [...prevUsers, ...users]);
          // If no new users were loaded, disable the button
          if (users.length === 0) {
            setUserLimit(100); // This will disable the button
          }
        } else {
          setTopUsers(users);
        }
      }
    } catch (error) {
      console.error('Error loading top users:', error);
    } finally {
      setLoadingUsers(false);
    }
  };

  // Load journey lessons (now static)
  const loadJourneyLessons = async () => {
    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/journey-lessons`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const lessons = await response.json();
        setJourneyLessons(lessons);
      }
    } catch (error) {
      console.error('Error loading journey lessons:', error);
      // Fallback to static data
      setJourneyLessons([
        { id: 1, course_slug: 'ackermann', title: "Ackermann's Formula", order: 1 },
        { id: 2, course_slug: 'pole-placement', title: 'Pole Placement', order: 2 },
        { id: 3, course_slug: 'step-response', title: 'Step Response', order: 3 }
      ]);
    }
  };

  // Load quiz statistics
  const loadQuizStats = async () => {
    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/monitoring/quiz-statistics`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const stats = await response.json();
        setQuizStats(stats);
      }
    } catch (error) {
      console.error('Error loading quiz stats:', error);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    loadTopUsers();
    loadJourneyLessons();
    loadQuizStats();
    loadUserAnalytics();
  }, []);

  const handleLoadMoreUsers = () => {
    const newLimit = 10; // Always load 10 more
    const offset = topUsers.length; // Start from current count
    setUserLimit(prev => Math.min(prev + 10, 100));
    loadTopUsers(newLimit, offset, true); // Append new users
  };

  const toggleCourseExpansion = (courseSlug) => {
    setExpandedCourses(prev => ({
      ...prev,
      [courseSlug]: !prev[courseSlug]
    }));
  };

  // Load user analytics
  const loadUserAnalytics = async () => {
    try {
      setLoadingAnalytics(true);
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/monitoring/user-analytics`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const analytics = await response.json();
        setUserAnalytics(analytics);
      } else {
        console.error('Failed to load user analytics:', response.status);
        setUserAnalytics(null);
      }
    } catch (error) {
      console.error('Error loading user analytics:', error);
      setUserAnalytics(null);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  // Group quiz stats by course
  const groupedStats = quizStats.reduce((acc, stat) => {
    if (!acc[stat.course]) {
      acc[stat.course] = [];
    }
    acc[stat.course].push(stat);
    return acc;
  }, {});

  const getCourseTitle = (courseSlug) => {
    const titles = {
      'ackermann': "Ackermann's Formula",
      'pole-placement': 'Pole Placement',
      'step-response': 'Step Response',
      'bode-plot': 'Bode Plot'
    };
    return titles[courseSlug] || courseSlug.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  return (
    <div className="monitoring-container">
      <div className="monitoring-header">
        <h2 className="monitoring-title">
          📊 System Analytics
        </h2>
        <p className="monitoring-subtitle">
          User rankings and quiz performance insights
        </p>
      </div>

      <div className="monitoring-content">
        {/* Top Users Section */}
        <div className="monitoring-section">
          <div className="section-header">
            <h3 className="section-title">🏆 Top Users Ranking</h3>
            <div className="section-controls">
              <button
                className="load-more-btn"
                onClick={handleLoadMoreUsers}
                disabled={userLimit >= 100}
              >
                Load More ({topUsers.length}/100)
              </button>
            </div>
          </div>

          <div className="users-ranking">
            {loadingUsers ? (
              <div className="loading-state">Loading user rankings...</div>
            ) : topUsers.length === 0 ? (
              <div className="empty-state">No users found</div>
            ) : (
              <div className="ranking-table">
                <div className="ranking-header">
                  <span className="rank-col">Rank</span>
                  <span className="user-col">Username</span>
                  <span className="score-col">Score</span>
                </div>
                {topUsers.map((user, index) => {
                  const rankDisplay = user.rank <= 3 ?
                    (user.rank === 1 ? '🥇' : user.rank === 2 ? '🥈' : '🥉') :
                    `#${user.rank}`;

                  return (
                    <div key={user.id} className="ranking-row">
                      <span className="rank-col">{rankDisplay}</span>
                      <span className="user-col">
                        <span>{user.username}</span>
                        {user.is_teacher === true ? <span className="monitoring-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
                      </span>
                      <span className="score-col">{user.score}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Quiz Statistics Section */}
        <div className="monitoring-section">
          <div className="section-header">
            <h3 className="section-title">📈 Quiz Performance Analytics</h3>
            <p className="section-description">
              Question-by-question statistics across all courses
            </p>
          </div>

          <div className="quiz-analytics">
            {loadingStats ? (
              <div className="loading-state">Loading quiz statistics...</div>
            ) : quizStats.length === 0 ? (
              <div className="empty-state">No quiz data available</div>
            ) : (
              (() => {
                // Group by course and filter only journey lessons
                const groupedByCourse = quizStats.reduce((acc, question) => {
                  if (!acc[question.course]) {
                    acc[question.course] = {
                      title: question.course_title,
                      questions: []
                    };
                  }
                  acc[question.course].questions.push(question);
                  return acc;
                }, {});

                // Filter and sort by journey lessons order
                return journeyLessons.map((lesson) => {
                  const courseData = groupedByCourse[lesson.course_slug];
                  if (!courseData) return null;

                  // All courses start collapsed by default
                  const isExpanded = expandedCourses[lesson.course_slug] || false;

                  return (
                  <div key={lesson.course_slug} className="course-analytics">
                    <div
                      className="monitoring-course-header"
                      onClick={() => toggleCourseExpansion(lesson.course_slug)}
                      style={{
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'flex-start',
                        alignItems: 'center',
                        padding: '18px 24px',
                        background: isExpanded
                          ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(147, 51, 234, 0.15) 100%)'
                          : 'linear-gradient(135deg, rgba(30, 41, 59, 0.8) 0%, rgba(51, 65, 85, 0.6) 100%)',
                        borderRadius: '16px',
                        marginBottom: '16px',
                        border: isExpanded
                          ? '1px solid rgba(59, 130, 246, 0.3)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                        boxShadow: isExpanded
                          ? '0 8px 32px rgba(59, 130, 246, 0.2)'
                          : '0 4px 16px rgba(0, 0, 0, 0.1)',
                        transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                        position: 'relative',
                        overflow: 'hidden'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1 }}>
                        <div style={{
                          width: '44px',
                          height: '44px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: isExpanded
                            ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.25) 0%, rgba(147, 51, 234, 0.25) 100%)'
                            : 'linear-gradient(135deg, rgba(71, 85, 105, 0.6) 0%, rgba(51, 65, 85, 0.4) 100%)',
                          borderRadius: '12px',
                          border: isExpanded
                            ? '1px solid rgba(59, 130, 246, 0.4)'
                            : '1px solid rgba(148, 163, 184, 0.3)',
                          boxShadow: isExpanded
                            ? '0 4px 12px rgba(59, 130, 246, 0.2)'
                            : '0 2px 8px rgba(0, 0, 0, 0.1)',
                          transition: 'all 0.4s ease'
                        }}>
                          <span style={{
                            fontSize: '20px',
                            filter: isExpanded
                              ? 'drop-shadow(0 2px 4px rgba(59, 130, 246, 0.3))'
                              : 'none',
                            transition: 'filter 0.3s ease'
                          }}>
                            📚
                          </span>
                        </div>
                        <div style={{ flex: 1 }}>
                          <h4 style={{
                            margin: 0,
                            fontSize: '18px',
                            fontWeight: '600',
                            color: isExpanded ? '#60a5fa' : '#f8fafc',
                            textShadow: isExpanded
                              ? '0 2px 4px rgba(96, 165, 250, 0.3)'
                              : '0 1px 2px rgba(0, 0, 0, 0.1)',
                            transition: 'all 0.3s ease'
                          }}>
                            {lesson.title}
                          </h4>
                          <p style={{
                            margin: '6px 0 0 0',
                            color: isExpanded
                              ? 'rgba(148, 163, 184, 0.9)'
                              : 'rgba(148, 163, 184, 0.7)',
                            fontSize: '14px',
                            fontWeight: '400',
                            opacity: isExpanded ? 1 : 0.8,
                            transition: 'all 0.3s ease'
                          }}>
                            {courseData.questions.length} Questions • {courseData.questions.reduce((sum, q) => sum + q.all_time.total_answers, 0)} Total Answers
                          </p>
                        </div>
                      </div>
                      <div
                        className="expand-button"
                        style={{
                          padding: '6px 14px',
                          background: isExpanded
                            ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)'
                            : 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(147, 51, 234, 0.1) 100%)',
                          borderRadius: '16px',
                          border: isExpanded
                            ? '1px solid rgba(239, 68, 68, 0.3)'
                            : '1px solid rgba(59, 130, 246, 0.3)',
                          color: isExpanded
                            ? 'rgba(239, 68, 68, 0.9)'
                            : 'rgba(59, 130, 246, 0.9)',
                          fontSize: '12px',
                          fontWeight: '500',
                          cursor: 'pointer',
                          transition: 'all 0.3s ease',
                          userSelect: 'none'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'scale(1.05)';
                          e.currentTarget.style.boxShadow = isExpanded
                            ? '0 4px 12px rgba(239, 68, 68, 0.2)'
                            : '0 4px 12px rgba(59, 130, 246, 0.2)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'scale(1)';
                          e.currentTarget.style.boxShadow = 'none';
                        }}
                      >
                        {isExpanded ? '▲ Collapse' : '▼ Expand'}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="course-content">
                        <div className="questions-grid" style={{
                          padding: '20px',
                          animation: 'fadeInUp 0.4s ease-out 0.2s both'
                        }}>
                      {courseData.questions.map((question) => (
                        <div key={`${lesson.course_slug}_${question.question_id}`} className="question-card">
                          <div className="question-header">
                            <span className="question-number">Q{question.question_id}</span>
                            <span className="correct-rate">
                              Correct: {question.correct_option ? ['A', 'B', 'C', 'D'][parseInt(question.correct_option)] : 'N/A'}
                            </span>
                          </div>

                          <div className="question-stats">
                            {/* First Time Statistics */}
                            <div className="stats-section">
                              <h5 className="stats-section-title">First-Time Answers</h5>
                              <div className="stat-item">
                                <span className="stat-label">Total First Answers:</span>
                                <span className="stat-value">{question.first_time.total_answers}</span>
                              </div>
                              {question.first_time.total_answers > 0 && (
                                <div className="stat-item">
                                  <span className="stat-label">Correct Rate:</span>
                                  <span className="stat-value">{question.first_time.correct_percentage}%</span>
                                </div>
                              )}
                              <div className="options-breakdown">
                                <span className="stat-label">Option Distribution:</span>
                                <div className="options-list">
                                  {['A', 'B', 'C', 'D'].map((optionLabel, index) => {
                                    const percentage = question.first_time.option_counts[index.toString()] || 0;
                                    const isCorrect = question.correct_option === index.toString();
                                    return (
                                      <span key={`first-${optionLabel}`} className={`option-stat ${isCorrect ? 'correct-option' : ''}`}>
                                        {optionLabel}: {percentage}%
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>

                            {/* All Time Statistics */}
                            <div className="stats-section">
                              <h5 className="stats-section-title">All-Time Answers</h5>
                              <div className="stat-item">
                                <span className="stat-label">Total Answers:</span>
                                <span className="stat-value">{question.all_time.total_answers}</span>
                              </div>
                              {question.all_time.total_answers > 0 && (
                                <div className="stat-item">
                                  <span className="stat-label">Correct Rate:</span>
                                  <span className="stat-value">{question.all_time.correct_percentage}%</span>
                                </div>
                              )}
                              <div className="options-breakdown">
                                <span className="stat-label">Option Distribution:</span>
                                <div className="options-list">
                                  {['A', 'B', 'C', 'D'].map((optionLabel, index) => {
                                    const percentage = question.all_time.option_counts[index.toString()] || 0;
                                    const isCorrect = question.correct_option === index.toString();
                                    return (
                                      <span key={`all-${optionLabel}`} className={`option-stat ${isCorrect ? 'correct-option' : ''}`}>
                                        {optionLabel}: {percentage}%
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                      </div>
                    )}
                  </div>
                );
              }).filter(Boolean);
              })()
            )}
          </div>
        </div>

        {/* User Analytics Section */}
        <div className="monitoring-section">
          <div className="section-header">
            <h3 className="section-title">👥 User Demographics & Engagement</h3>
            <p className="section-description">
              Comprehensive analysis of user academic levels, course completion, and interests
            </p>
          </div>

          {loadingAnalytics ? (
            <div className="loading-state">Loading user analytics...</div>
          ) : !userAnalytics || userAnalytics.error ? (
            <div className="empty-state">
              {userAnalytics?.error || 'No analytics data available'}
            </div>
          ) : (
            <div className="analytics-grid">
              {/* Academic Levels Distribution */}
              <div className="analytics-card">
                <div className="analytics-header">
                  <div className="analytics-header-left">
                    <div className="analytics-icon">🎓</div>
                    <h4>Academic Levels</h4>
                  </div>
                  <span className="analytics-user-count">
                    from {userAnalytics.grade_distribution.users_with_data} users
                  </span>
                </div>
                <div className="analytics-content">
                  {(() => {
                    const items = Object.entries(userAnalytics.grade_distribution.data || {})
                      .sort(([,a], [,b]) => b.percentage - a.percentage)
                      .slice(0, showAllGradeLevels ? undefined : 6)
                      .map(([level, data]) => (
                        <div key={level} className="analytics-item">
                          <div className="analytics-label">
                            {level.charAt(0).toUpperCase() + level.slice(1)}
                          </div>
                          <div className="analytics-bar">
                            <div
                              className="analytics-fill"
                              style={{
                                width: `${Math.min(data.percentage * 2.5, 100)}%`,
                                background: 'linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%)'
                              }}
                            />
                            <div className="analytics-value">
                              <span className="analytics-percentage">{data.percentage}%</span>
                              <span className="analytics-count">({data.count})</span>
                            </div>
                          </div>
                        </div>
                      ));

                    const showMore = Object.keys(userAnalytics.grade_distribution.data || {}).length > 6 && (
                      <div className="show-more-container">
                        <button
                          className="show-more-button"
                          onClick={() => setShowAllGradeLevels(!showAllGradeLevels)}
                        >
                          {showAllGradeLevels ? 'Show Less' : `Show ${Object.keys(userAnalytics.grade_distribution.data).length - 6} More`}
                        </button>
                      </div>
                    );

                    return [items, showMore];
                  })()}
                </div>
              </div>

              {/* Course Completion */}
              <div className="analytics-card">
                <div className="analytics-header">
                  <div className="analytics-header-left">
                    <div className="analytics-icon">✅</div>
                    <h4>Course Engagement</h4>
                  </div>
                  <span className="analytics-user-count">
                    from {userAnalytics.course_completion.users_with_data} users
                  </span>
                </div>
                <div className="analytics-content">
                  {(() => {
                    const items = Object.entries(userAnalytics.course_completion.data || {})
                      .sort(([,a], [,b]) => b.percentage - a.percentage)
                      .slice(0, showAllCourses ? undefined : 6)
                      .map(([course, data]) => {
                        const courseInfo = ONBOARDING_COURSES.find(c => c.value === course);
                        return (
                          <div key={course} className="analytics-item">
                            <div className="analytics-label">
                              {courseInfo ? `${courseInfo.emoji} ${courseInfo.label}` : course.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                            </div>
                            <div className="analytics-bar">
                              <div
                                className="analytics-fill"
                                style={{
                                  width: `${Math.min(data.percentage * 2.5, 100)}%`,
                                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                                }}
                              />
                              <div className="analytics-value">
                                <span className="analytics-percentage">{data.percentage}%</span>
                                <span className="analytics-count">({data.completed_count})</span>
                              </div>
                            </div>
                          </div>
                        );
                      });

                    const showMore = Object.keys(userAnalytics.course_completion.data || {}).length > 6 && (
                      <div className="show-more-container">
                        <button
                          className="show-more-button"
                          onClick={() => setShowAllCourses(!showAllCourses)}
                        >
                          {showAllCourses ? 'Show Less' : `Show ${Object.keys(userAnalytics.course_completion.data).length - 6} More`}
                        </button>
                      </div>
                    );

                    return [items, showMore];
                  })()}
                </div>
              </div>

              {/* Interest Distribution */}
              <div className="analytics-card">
                <div className="analytics-header">
                  <div className="analytics-header-left">
                    <div className="analytics-icon">💡</div>
                    <h4>Interest Areas</h4>
                  </div>
                  <span className="analytics-user-count">
                    from {userAnalytics.interest_distribution.users_with_data} users
                  </span>
                </div>
                <div className="analytics-content">
                  {(() => {
                    const items = Object.entries(userAnalytics.interest_distribution.data || {})
                      .sort(([,a], [,b]) => b.percentage - a.percentage)
                      .slice(0, showAllInterests ? undefined : 6)
                      .map(([interest, data]) => {
                        const interestInfo = ALL_INTERESTS.find(i => i.value === interest);
                        return (
                          <div key={interest} className="analytics-item">
                            <div className="analytics-label">
                              {interestInfo ? `${interestInfo.emoji} ${interestInfo.label}` : interest.charAt(0).toUpperCase() + interest.slice(1)}
                            </div>
                            <div className="analytics-bar">
                              <div
                                className="analytics-fill"
                                style={{
                                  width: `${Math.min(data.percentage * 2.5, 100)}%`,
                                  background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                                }}
                              />
                              <div className="analytics-value">
                                <span className="analytics-percentage">{data.percentage}%</span>
                                <span className="analytics-count">({data.count})</span>
                              </div>
                            </div>
                          </div>
                        );
                      });

                    const showMore = Object.keys(userAnalytics.interest_distribution.data || {}).length > 6 && (
                      <div className="show-more-container">
                        <button
                          className="show-more-button"
                          onClick={() => setShowAllInterests(!showAllInterests)}
                        >
                          {showAllInterests ? 'Show Less' : `Show ${Object.keys(userAnalytics.interest_distribution.data).length - 6} More`}
                        </button>
                      </div>
                    );

                    return [items, showMore];
                  })()}
                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Monitoring;
