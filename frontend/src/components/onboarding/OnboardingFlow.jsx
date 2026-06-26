// frontend/src/components/onboarding/OnboardingFlow.jsx

import React, { useState } from 'react';
import './OnboardingFlow.css';
import {
  EDUCATION_LEVELS,
  ONBOARDING_COURSES,
  ALL_INTERESTS,
  INTERESTS_PER_PAGE,
  AVATAR_MODELS,
  DEFAULT_MALE_AVATAR,
  DEFAULT_FEMALE_AVATAR,
} from '../../constants/onboarding.constants';

const OnboardingFlow = ({ isOpen, onComplete, onSkip }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [gradeLevel, setGradeLevel] = useState(null);
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [interestPage, setInterestPage] = useState(0);
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedMaleAvatar, setSelectedMaleAvatar] = useState(DEFAULT_MALE_AVATAR);
  const [selectedFemaleAvatar, setSelectedFemaleAvatar] = useState(DEFAULT_FEMALE_AVATAR);

  if (!isOpen) return null;

  const educationLevels = EDUCATION_LEVELS;
  const courses = ONBOARDING_COURSES;
  const allInterests = ALL_INTERESTS;

  const interestsPerPage = INTERESTS_PER_PAGE;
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
    } else if (currentStep === 3) {
      setCurrentStep(4);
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
    if (currentStep === 4) {
      setCurrentStep(3);
    } else if (currentStep === 3) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(1);
    }
  };

  const handleSubmit = async () => {
    await onComplete({ 
      gradeLevel: gradeLevel || null, 
      courses: selectedCourses,
      interests: selectedInterests,
      avatar_3d_male: selectedMaleAvatar,
      avatar_3d_female: selectedFemaleAvatar,
    });
  };

  const handleSkipStep = () => {
    if (currentStep === 1) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(3);
    } else if (currentStep === 3) {
      setCurrentStep(4);
    } else {
      handleSubmit();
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
        ) : currentStep === 3 ? (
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
                className="onboarding-btn onboarding-btn-next"
                onClick={handleNext}
              >
                Next
              </button>
            </div>
          </div>
        ) : (
          // Step 4: Avatar Selection (male + female)
          <div className="onboarding-content">
            <div className="onboarding-header">
              <h2 className="onboarding-title">Choose your avatars</h2>
              <p className="onboarding-subtitle">
                Pick one male and one female avatar for your video lessons
              </p>
            </div>

            <p className="avatar-section-label">Male Avatars</p>
            <div className="avatar-models-grid">
              {AVATAR_MODELS.filter(m => m.gender === 'male').map((m) => (
                <button
                  key={m.value}
                  className={`avatar-model-card ${selectedMaleAvatar === m.value ? 'selected' : ''}`}
                  onClick={() => setSelectedMaleAvatar(m.value)}
                >
                  <img src={m.preview} alt={m.label} className="avatar-model-preview" />
                  <span className="avatar-model-label">{m.label}</span>
                </button>
              ))}
            </div>

            <p className="avatar-section-label">Female Avatars</p>
            <div className="avatar-models-grid">
              {AVATAR_MODELS.filter(m => m.gender === 'female').map((m) => (
                <button
                  key={m.value}
                  className={`avatar-model-card ${selectedFemaleAvatar === m.value ? 'selected' : ''}`}
                  onClick={() => setSelectedFemaleAvatar(m.value)}
                >
                  <img src={m.preview} alt={m.label} className="avatar-model-preview" />
                  <span className="avatar-model-label">{m.label}</span>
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
          <div className={`progress-dot ${currentStep >= 4 ? 'active' : ''}`}></div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingFlow;

