// frontend/src/components/layout/DeltaLearningPath/config/lessonConfig.js

import { LESSONS as STATIC_LESSONS } from "../../../../constants/learningPath.constants";

export const LESSONS = STATIC_LESSONS.map((lesson) => ({
  ...lesson,
  active: true,
}));

const LESSONS_ENDPOINT = "/content/courses.json";

const normalizeCourseToLesson = (course) => {
  const id = String(course?.slug || "").trim();
  if (!id) return null;

  return {
    id,
    title: String(course?.title || id),
    topic: String(course?.description || "Course material"),
    active: Boolean(course?.active),
  };
};

export const isLessonActive = (lesson) => lesson?.active !== false;

export const getFirstActiveLesson = (lessons = LESSONS) =>
  lessons.find(isLessonActive) || lessons[0] || null;

export const buildInitialLocks = (lessons = LESSONS) => {
  const locks = {};
  let firstActiveUnlocked = false;

  lessons.forEach((lesson) => {
    if (!isLessonActive(lesson)) {
      locks[lesson.id] = true;
      return;
    }

    if (!firstActiveUnlocked) {
      locks[lesson.id] = false;
      firstActiveUnlocked = true;
      return;
    }

    locks[lesson.id] = true;
  });

  return locks;
};

export const buildLocksFromQuizScores = (lessons = LESSONS, quizScores = {}) => {
  const locks = buildInitialLocks(lessons);
  const activeLessons = lessons.filter(isLessonActive);

  for (let i = 0; i < activeLessons.length - 1; i++) {
    const currentLesson = activeLessons[i];
    const nextLesson = activeLessons[i + 1];
    const percentage = Number(quizScores?.[currentLesson.id]?.percentage || 0);

    if (percentage >= 70) {
      locks[nextLesson.id] = false;
    }
  }

  return locks;
};

/**
 * Once a lesson is marked unlocked (false) in baselineLocks, keep it unlocked even if
 * the learner retakes an earlier quiz and scores below the unlock threshold.
 */
export const mergeLocksPreservingUnlocked = (
  lessons = LESSONS,
  computedLocks = {},
  baselineLocks = {},
) => {
  const merged = {};
  for (const lesson of lessons) {
    if (!isLessonActive(lesson)) {
      merged[lesson.id] = true;
      continue;
    }
    if (baselineLocks[lesson.id] === false) {
      merged[lesson.id] = false;
      continue;
    }
    merged[lesson.id] = Boolean(computedLocks[lesson.id]);
  }
  return merged;
};

export const mergeLockedLessons = (existingLocks = {}, lessons = LESSONS) => {
  if (!existingLocks || Object.keys(existingLocks).length === 0) {
    return buildInitialLocks(lessons);
  }

  const mergedLocks = {};
  let hasUnlockedActiveLesson = false;

  lessons.forEach((lesson) => {
    if (!isLessonActive(lesson)) {
      mergedLocks[lesson.id] = true;
      return;
    }

    if (Object.prototype.hasOwnProperty.call(existingLocks, lesson.id)) {
      mergedLocks[lesson.id] = Boolean(existingLocks[lesson.id]);
      if (!mergedLocks[lesson.id]) {
        hasUnlockedActiveLesson = true;
      }
      return;
    }

    mergedLocks[lesson.id] = true;
  });

  if (!hasUnlockedActiveLesson) {
    const firstActive = getFirstActiveLesson(lessons);
    if (firstActive) {
      mergedLocks[firstActive.id] = false;
    }
  }

  return mergedLocks;
};

export const fetchJourneyLessons = async () => {
  const response = await fetch(LESSONS_ENDPOINT);
  if (!response.ok) {
    throw new Error("Failed to load courses list for journey");
  }

  const courses = await response.json();
  if (!Array.isArray(courses)) return LESSONS;

  const normalizedLessons = courses
    .map(normalizeCourseToLesson)
    .filter(Boolean);

  return normalizedLessons.length > 0 ? normalizedLessons : LESSONS;
};
  
