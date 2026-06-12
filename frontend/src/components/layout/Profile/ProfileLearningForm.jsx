// frontend/src/components/layout/Profile/ProfileLearningForm.jsx

import React, { useEffect, useState } from 'react';
import {
  AVATAR_MODELS,
  DEFAULT_FEMALE_AVATAR,
  DEFAULT_MALE_AVATAR,
  EDUCATION_LEVELS,
  ONBOARDING_COURSES,
  ALL_INTERESTS,
  INTERESTS_PER_PAGE,
} from '../../../constants/constants';

const ProfileLearningForm = ({ profile, onSave, saving, saved }) => {
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [gradeLevel, setGradeLevel] = useState(null);
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [interestPage, setInterestPage] = useState(0);
  const [maleAvatar, setMaleAvatar] = useState(DEFAULT_MALE_AVATAR);
  const [femaleAvatar, setFemaleAvatar] = useState(DEFAULT_FEMALE_AVATAR);

  useEffect(() => {
    if (!profile) return;
    const gl = profile.grade_level;
    if (gl?.level) {
      setSelectedLevel(gl.level);
      setSelectedGrade(gl.year ?? '');
      setGradeLevel(gl);
    }
    setSelectedCourses(profile.courses || []);
    setSelectedInterests(profile.interests || []);
    setMaleAvatar(profile.avatar_3d_male || DEFAULT_MALE_AVATAR);
    setFemaleAvatar(profile.avatar_3d_female || DEFAULT_FEMALE_AVATAR);
  }, [profile]);

  const getGradeNumbers = () => {
    const level = EDUCATION_LEVELS.find((l) => l.value === selectedLevel);
    if (!level) return [];
    const [min, max] = level.gradeRange;
    return Array.from({ length: max - min + 1 }, (_, i) => min + i);
  };

  const handleLevelSelect = (level) => {
    setSelectedLevel(level);
    setSelectedGrade('');
    setGradeLevel(null);
  };

  const handleGradeSelect = (grade) => {
    setSelectedGrade(grade);
    const levelData = EDUCATION_LEVELS.find((l) => l.value === selectedLevel);
    setGradeLevel({
      level: selectedLevel,
      label: levelData?.label || selectedLevel,
      year: grade,
    });
  };

  const currentInterests = ALL_INTERESTS.filter((i) => i.page === interestPage);
  const totalInterestPages = Math.ceil(ALL_INTERESTS.length / INTERESTS_PER_PAGE);

  const handleSubmit = () => {
    onSave({
      grade_level: gradeLevel,
      courses: selectedCourses,
      interests: selectedInterests,
      avatar_3d_male: maleAvatar,
      avatar_3d_female: femaleAvatar,
    });
  };

  return (
    <div className="profile-learning-form">
      <div className="profile-learning-block">
        <h4>Education level</h4>
        <div className="profile-chip-grid">
          {EDUCATION_LEVELS.map((level) => (
            <button
              key={level.value}
              type="button"
              className={`profile-chip ${selectedLevel === level.value ? 'selected' : ''}`}
              onClick={() => handleLevelSelect(level.value)}
            >
              {level.emoji} {level.label}
            </button>
          ))}
        </div>
        {selectedLevel ? (
          <div className="profile-grade-row">
            {getGradeNumbers().map((num) => (
              <button
                key={num}
                type="button"
                className={`profile-grade-btn ${selectedGrade === num ? 'selected' : ''}`}
                onClick={() => handleGradeSelect(num)}
              >
                {num}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="profile-learning-block">
        <h4>Courses completed</h4>
        <div className="profile-chip-grid">
          {ONBOARDING_COURSES.map((course) => (
            <button
              key={course.value}
              type="button"
              className={`profile-chip ${selectedCourses.includes(course.value) ? 'selected' : ''}`}
              onClick={() =>
                setSelectedCourses((prev) =>
                  prev.includes(course.value)
                    ? prev.filter((c) => c !== course.value)
                    : [...prev, course.value]
                )
              }
            >
              {course.emoji} {course.label}
            </button>
          ))}
        </div>
      </div>

      <div className="profile-learning-block">
        <h4>Interests</h4>
        <div className="profile-chip-grid">
          {currentInterests.map((interest) => (
            <button
              key={interest.value}
              type="button"
              className={`profile-chip ${selectedInterests.includes(interest.value) ? 'selected' : ''}`}
              onClick={() =>
                setSelectedInterests((prev) =>
                  prev.includes(interest.value)
                    ? prev.filter((i) => i !== interest.value)
                    : [...prev, interest.value]
                )
              }
            >
              {interest.emoji} {interest.label}
            </button>
          ))}
        </div>
        <div className="profile-pagination">
          <button type="button" disabled={interestPage === 0} onClick={() => setInterestPage((p) => p - 1)}>
            Prev
          </button>
          <span>{interestPage + 1} / {totalInterestPages}</span>
          <button
            type="button"
            disabled={interestPage >= totalInterestPages - 1}
            onClick={() => setInterestPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </div>

      <div className="profile-learning-block">
        <h4>3D avatars</h4>
        <p className="profile-hint">Used in learning path videos</p>
        <div className="profile-avatar-3d-grid">
          {AVATAR_MODELS.filter((a) => a.gender === 'male').map((avatar) => (
            <button
              key={avatar.value}
              type="button"
              className={`profile-avatar-3d-card ${maleAvatar === avatar.value ? 'selected' : ''}`}
              onClick={() => setMaleAvatar(avatar.value)}
            >
              <img src={avatar.preview} alt={avatar.label} />
              <span>{avatar.label}</span>
            </button>
          ))}
          {AVATAR_MODELS.filter((a) => a.gender === 'female').map((avatar) => (
            <button
              key={avatar.value}
              type="button"
              className={`profile-avatar-3d-card ${femaleAvatar === avatar.value ? 'selected' : ''}`}
              onClick={() => setFemaleAvatar(avatar.value)}
            >
              <img src={avatar.preview} alt={avatar.label} />
              <span>{avatar.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="profile-section-actions">
        {saved ? (
          <span className="profile-saved-msg">Learning profile saved</span>
        ) : (
          <button type="button" className="profile-btn profile-btn--primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving...' : 'Save learning profile'}
          </button>
        )}
      </div>
    </div>
  );
};

export default ProfileLearningForm;
