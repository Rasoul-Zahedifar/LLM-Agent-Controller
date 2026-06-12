// frontend/src/constants/onboarding.constants.js

export const EDUCATION_LEVELS = [
  { value: 'undergrad', label: 'Undergraduate', emoji: '🎓', hasGrade: true, gradeRange: [1, 5] },
  { value: 'grad-master', label: 'Graduate (Master)', emoji: '👨‍🎓', hasGrade: true, gradeRange: [1, 3] },
  { value: 'grad-phd', label: 'Graduate (PhD)', emoji: '🔬', hasGrade: true, gradeRange: [1, 8] },
];

export const ONBOARDING_COURSES = [
  { value: 'linear-control', label: 'Linear Control', emoji: '📐' },
  { value: 'nonlinear-control', label: 'Nonlinear Control', emoji: '🌀' },
  { value: 'advanced-control', label: 'Advanced Control', emoji: '⚡' },
  { value: 'robust-control', label: 'Robust Control', emoji: '💪' },
  { value: 'optimal-control', label: 'Optimal Control', emoji: '🎯' },
  { value: 'adaptive-control', label: 'Adaptive Control', emoji: '🔄' },
];

export const ALL_INTERESTS = [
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

export const INTERESTS_PER_PAGE = 10;

export const AVATAR_MODELS = [
  { value: 'male_avatar_num1', label: 'Steve', gender: 'male', preview: '/assets/static/appUI/male1_preview.png' },
  { value: 'male_avatar_num2', label: 'Micheal', gender: 'male', preview: '/assets/static/appUI/male2_preview.png' },
  { value: 'female_avatar_num1', label: 'Mary', gender: 'female', preview: '/assets/static/appUI/female1_preview.png' },
];

export const DEFAULT_MALE_AVATAR = 'male_avatar_num1';
export const DEFAULT_FEMALE_AVATAR = 'female_avatar_num1';
