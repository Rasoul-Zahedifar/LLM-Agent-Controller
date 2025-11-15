// frontend/src/components/onboarding/OnboardingFlow.jsx

import React, { useState } from 'react';
import './OnboardingFlow.css';

const OnboardingFlow = ({ isOpen, onComplete, onSkip }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [gradeLevel, setGradeLevel] = useState(null);
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [interestPage, setInterestPage] = useState(0);
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');

  if (!isOpen) return null;

  const educationLevels = [
    { value: 'undergrad', label: 'Undergraduate', emoji: '🎓', hasGrade: true, gradeRange: [1, 5] },
    { value: 'grad-master', label: 'Graduate (Master)', emoji: '👨‍🎓', hasGrade: true, gradeRange: [1, 3] },
    { value: 'grad-phd', label: 'Graduate (PhD)', emoji: '🔬', hasGrade: true, gradeRange: [1, 8] },
  ];

  const courses = [
    { value: 'linear-control', label: 'Linear Control', emoji: '📐' },
    { value: 'nonlinear-control', label: 'Nonlinear Control', emoji: '🌀' },
    { value: 'advanced-control', label: 'Advanced Control', emoji: '⚡' },
    { value: 'robust-control', label: 'Robust Control', emoji: '💪' },
    { value: 'optimal-control', label: 'Optimal Control', emoji: '🎯' },
    { value: 'adaptive-control', label: 'Adaptive Control', emoji: '🔄' },
  ];

  // Expanded interests with pagination (10 per page)
  const allInterests = [
    // Page 1 - STEM
    { value: 'science', label: 'Science', emoji: '🔬', page: 0 },
    { value: 'math', label: 'Mathematics', emoji: '🔢', page: 0 },
    { value: 'technology', label: 'Technology', emoji: '💻', page: 0 },
    { value: 'engineering', label: 'Engineering', emoji: '⚙️', page: 0 },
    { value: 'physics', label: 'Physics', emoji: '⚛️', page: 0 },
    { value: 'chemistry', label: 'Chemistry', emoji: '🧪', page: 0 },
    { value: 'biology', label: 'Biology', emoji: '🧬', page: 0 },
    { value: 'robotics', label: 'Robotics', emoji: '🤖', page: 0 },
    { value: 'ai-ml', label: 'AI & Machine Learning', emoji: '🧠', page: 0 },
    { value: 'data-science', label: 'Data Science', emoji: '📊', page: 0 },
    
    // Page 2 - Arts & Humanities
    { value: 'arts', label: 'Arts', emoji: '🎨', page: 1 },
    { value: 'music', label: 'Music', emoji: '🎵', page: 1 },
    { value: 'reading', label: 'Reading', emoji: '📖', page: 1 },
    { value: 'writing', label: 'Writing', emoji: '✍️', page: 1 },
    { value: 'history', label: 'History', emoji: '🏛️', page: 1 },
    { value: 'languages', label: 'Languages', emoji: '🌍', page: 1 },
    { value: 'philosophy', label: 'Philosophy', emoji: '🤔', page: 1 },
    { value: 'literature', label: 'Literature', emoji: '📚', page: 1 },
    { value: 'theater', label: 'Theater', emoji: '🎭', page: 1 },
    { value: 'film', label: 'Film & Cinema', emoji: '🎬', page: 1 },
    
    // Page 3 - Sports & Activities
    { value: 'sports', label: 'Sports', emoji: '⚽', page: 2 },
    { value: 'fitness', label: 'Fitness', emoji: '💪', page: 2 },
    { value: 'dance', label: 'Dance', emoji: '💃', page: 2 },
    { value: 'gaming', label: 'Gaming', emoji: '🎮', page: 2 },
    { value: 'cooking', label: 'Cooking', emoji: '🍳', page: 2 },
    { value: 'photography', label: 'Photography', emoji: '📷', page: 2 },
    { value: 'travel', label: 'Travel', emoji: '✈️', page: 2 },
    { value: 'nature', label: 'Nature', emoji: '🌿', page: 2 },
    { value: 'yoga', label: 'Yoga & Meditation', emoji: '🧘', page: 2 },
    { value: 'outdoor', label: 'Outdoor Activities', emoji: '🏕️', page: 2 },
    
    // Page 4 - Business & Social
    { value: 'business', label: 'Business', emoji: '💼', page: 3 },
    { value: 'economics', label: 'Economics', emoji: '📈', page: 3 },
    { value: 'psychology', label: 'Psychology', emoji: '🧠', page: 3 },
    { value: 'sociology', label: 'Sociology', emoji: '👥', page: 3 },
    { value: 'politics', label: 'Politics', emoji: '🏛️', page: 3 },
    { value: 'environment', label: 'Environment', emoji: '🌍', page: 3 },
    { value: 'volunteering', label: 'Volunteering', emoji: '🤝', page: 3 },
    { value: 'leadership', label: 'Leadership', emoji: '👑', page: 3 },
    { value: 'entrepreneurship', label: 'Entrepreneurship', emoji: '🚀', page: 3 },
    { value: 'marketing', label: 'Marketing', emoji: '📣', page: 3 },
  ];

  const interestsPerPage = 10;
  const totalInterestPages = Math.ceil(allInterests.length / interestsPerPage);
  const currentInterests = allInterests.filter(i => i.page === interestPage);

  const handleLevelSelect = (level) => {
    setSelectedLevel(level);
    setSelectedGrade(''); // Reset grade when level changes
  };

  const handleGradeNumberSelect = (grade) => {
    setSelectedGrade(grade);
    // Create a structured grade level object
    const levelData = educationLevels.find(l => l.value === selectedLevel);
    setGradeLevel({
      level: selectedLevel,
      label: levelData?.label || selectedLevel,
      year: grade
    });
  };

  const handleCourseToggle = (value) => {
    setSelectedCourses((prev) => {
      if (prev.includes(value)) {
        return prev.filter((item) => item !== value);
      } else {
        return [...prev, value];
      }
    });
  };

  const handleInterestToggle = (value) => {
    setSelectedInterests((prev) => {
      if (prev.includes(value)) {
        return prev.filter((item) => item !== value);
      } else {
        return [...prev, value];
      }
    });
  };

  const handleNext = () => {
    if (currentStep === 1 && selectedLevel && selectedGrade) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(3);
    }
  };

  // Generate grade numbers based on selected level
  const getGradeNumbers = () => {
    const level = educationLevels.find(l => l.value === selectedLevel);
    if (!level) return [];
    const [min, max] = level.gradeRange;
    const grades = [];
    for (let i = min; i <= max; i++) {
      grades.push(i);
    }
    return grades;
  };

  const handleBack = () => {
    if (currentStep === 3) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(1);
    }
  };

  const handleSubmit = async () => {
    // Allow submission even with empty selections
    await onComplete({ 
      gradeLevel: gradeLevel || null, 
      courses: selectedCourses,
      interests: selectedInterests 
    });
  };

  const handleSkipStep = () => {
    if (currentStep === 1) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(3);
    } else {
      onSkip();
    }
  };

  return (
    <div className="onboarding-overlay">
      <div className="onboarding-modal">
        <button className="onboarding-close" onClick={onSkip}>
          ×
        </button>

        {currentStep === 1 ? (
          // Step 1: Grade Level
          <div className="onboarding-content">
            <div className="onboarding-header">
              <h2 className="onboarding-title">What is your education level?</h2>
              <p className="onboarding-subtitle">
                Select your level and then choose your year/grade
              </p>
            </div>

            {/* Education Level Selection */}
            <div className="education-levels-grid">
              {educationLevels.map((level) => (
                <button
                  key={level.value}
                  className={`education-level-card ${
                    selectedLevel === level.value ? 'selected' : ''
                  }`}
                  onClick={() => handleLevelSelect(level.value)}
                >
                  <span className="level-emoji">{level.emoji}</span>
                  <span className="level-label">{level.label}</span>
                </button>
              ))}
            </div>

            {/* Grade Number Selection */}
            {selectedLevel && (
              <div className="grade-numbers-section">
                <p className="grade-numbers-label">Select your year/grade:</p>
                <div className="grade-numbers-grid">
                  {getGradeNumbers().map((num) => (
                    <button
                      key={num}
                      className={`grade-number-btn ${
                        selectedGrade === num ? 'selected' : ''
                      }`}
                      onClick={() => handleGradeNumberSelect(num)}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="onboarding-actions">
              <button className="onboarding-btn onboarding-btn-skip" onClick={handleSkipStep}>
                Skip
              </button>
              <button
                className="onboarding-btn onboarding-btn-next"
                onClick={handleNext}
                disabled={!selectedLevel || !selectedGrade}
              >
                Next
              </button>
            </div>
          </div>
        ) : currentStep === 2 ? (
          // Step 2: Courses Passed
          <div className="onboarding-content">
            <div className="onboarding-header">
              <h2 className="onboarding-title">Which courses have you taken?</h2>
              <p className="onboarding-subtitle">
                Select all control courses you've completed (optional)
              </p>
            </div>

            <div className="courses-grid">
              {courses.map((course) => (
                <button
                  key={course.value}
                  className={`onboarding-course-card ${
                    selectedCourses.includes(course.value) ? 'selected' : ''
                  }`}
                  onClick={() => handleCourseToggle(course.value)}
                >
                  <span className="onboarding-course-emoji">{course.emoji}</span>
                  <span className="onboarding-course-label">{course.label}</span>
                </button>
              ))}
            </div>

            <div className="onboarding-actions">
              <button className="onboarding-btn onboarding-btn-back" onClick={handleBack}>
                Back
              </button>
              <button className="onboarding-btn onboarding-btn-skip" onClick={handleSkipStep}>
                Skip
              </button>
              <button
                className="onboarding-btn onboarding-btn-next"
                onClick={handleNext}
              >
                Next
              </button>
            </div>
          </div>
        ) : (
          // Step 3: Interests with Pagination
          <div className="onboarding-content">
            <div className="onboarding-header">
              <h2 className="onboarding-title">What are your interests?</h2>
              <p className="onboarding-subtitle">
                Select any that apply - completely optional
              </p>
            </div>

            <div className="interests-grid">
              {currentInterests.map((interest) => (
                <button
                  key={interest.value}
                  className={`interest-card ${
                    selectedInterests.includes(interest.value) ? 'selected' : ''
                  }`}
                  onClick={() => handleInterestToggle(interest.value)}
                >
                  <span className="interest-emoji">{interest.emoji}</span>
                  <span className="interest-label">{interest.label}</span>
                </button>
              ))}
            </div>

            {/* Pagination Controls */}
            <div className="pagination-controls">
              <button
                className="pagination-btn"
                onClick={() => setInterestPage(Math.max(0, interestPage - 1))}
                disabled={interestPage === 0}
              >
                ← Previous
              </button>
              <span className="pagination-info">
                Page {interestPage + 1} of {totalInterestPages}
              </span>
              <button
                className="pagination-btn"
                onClick={() => setInterestPage(Math.min(totalInterestPages - 1, interestPage + 1))}
                disabled={interestPage === totalInterestPages - 1}
              >
                Next →
              </button>
            </div>

            <div className="onboarding-actions">
              <button className="onboarding-btn onboarding-btn-back" onClick={handleBack}>
                Back
              </button>
              <button className="onboarding-btn onboarding-btn-skip" onClick={handleSkipStep}>
                Skip
              </button>
              <button
                className="onboarding-btn onboarding-btn-submit"
                onClick={handleSubmit}
              >
                Complete
              </button>
            </div>
          </div>
        )}

        <div className="onboarding-progress">
          <div className={`progress-dot ${currentStep >= 1 ? 'active' : ''}`}></div>
          <div className={`progress-dot ${currentStep >= 2 ? 'active' : ''}`}></div>
          <div className={`progress-dot ${currentStep >= 3 ? 'active' : ''}`}></div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingFlow;

