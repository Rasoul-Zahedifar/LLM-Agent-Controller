// frontend/src/components/layout/DailyQuestion/dailyQuestionService.js

import fetchInstance from '../../../api/fetchInstance';
import { API_BASE_URL } from '../../../constants/constants';
import {
  buildLocksFromQuizScores,
  fetchJourneyLessons,
  isLessonActive,
} from '../DeltaLearningPath/config/lessonConfig';

const JOURNEY_LAST_VIEW_KEY = 'dlp_journey_last_view_v1';

export const DAILY_EMPTY_MESSAGE =
  'No daily questions are available for your unlocked Journey lessons yet.';
export const DAILY_DONE_MESSAGE = "You've completed today's daily questions.";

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

function getStoredArray(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getAnsweredQuestionIds(username) {
  if (!username) return [];
  return getStoredArray(`answered_questions_${username}`);
}

export function getSeenQuestionIds(username) {
  if (!username) return [];
  return getStoredArray(`seen_questions_${username}`);
}

export function markQuestionAsAnswered(username, questionId) {
  if (!username || questionId === undefined || questionId === null) return;
  const answered = getAnsweredQuestionIds(username);
  if (!answered.includes(questionId)) {
    answered.push(questionId);
    localStorage.setItem(`answered_questions_${username}`, JSON.stringify(answered));
  }
  const seen = getSeenQuestionIds(username);
  const updatedSeen = seen.filter((id) => id !== questionId);
  if (updatedSeen.length !== seen.length) {
    localStorage.setItem(`seen_questions_${username}`, JSON.stringify(updatedSeen));
  }
}

export function markQuestionAsSeen(username, questionId) {
  if (!username || questionId === undefined || questionId === null) return;
  const seen = getSeenQuestionIds(username);
  if (!seen.includes(questionId)) {
    seen.push(questionId);
    localStorage.setItem(`seen_questions_${username}`, JSON.stringify(seen));
  }
}

export function getDailyQuestionsFromStorage(username) {
  if (!username) return [];
  const today = new Date().toDateString();
  return getStoredArray(`daily_questions_${username}_${today}`);
}

export function setDailyQuestionsInStorage(username, questions) {
  if (!username) return;
  const today = new Date().toDateString();
  localStorage.setItem(`daily_questions_${username}_${today}`, JSON.stringify(questions));
}

export function syncDailyQuestionDay(username) {
  if (!username) return;
  const today = new Date().toDateString();
  const lastSeenDate = localStorage.getItem(`last_seen_date_${username}`);
  if (lastSeenDate !== today) {
    localStorage.removeItem(`seen_questions_${username}`);
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    localStorage.removeItem(`daily_questions_${username}_${yesterday}`);
    localStorage.setItem(`last_seen_date_${username}`, today);
  }
}

export function getDailyUnansweredCount(username) {
  if (!username) return 0;

  const dailyQuestions = getDailyQuestionsFromStorage(username);
  if (!dailyQuestions.length) return 0;

  const answeredSet = new Set(getAnsweredQuestionIds(username).map((id) => String(id)));

  return dailyQuestions.reduce((count, question) => {
    if (!question || question.id === undefined || question.id === null) {
      return count;
    }
    return answeredSet.has(String(question.id)) ? count : count + 1;
  }, 0);
}

async function getDailyQuestionContext() {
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
    activeOrdered.filter((lesson) => computedLocks[lesson.id] === false).map((l) => l.id),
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
}

function pickDailyQuestionSet(
  questionList,
  answeredIds,
  focusLessonId,
  previousLessonIds,
  dailyTargetCount,
) {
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
    (q) => previousLessonIds.includes(q.category) && notAnswered(q) && !used.has(q.id),
  );
  const oneFromPrev = shuffleCopy(prevPool).slice(0, 1);
  if (oneFromPrev.length < 1) return [];

  return [...twoFromFocus, ...oneFromPrev];
}

/**
 * Resolves today's daily questions, caches them in localStorage, and returns the active set.
 * Safe to call on Home mount so the sidebar badge reflects unanswered count before the popup opens.
 */
export async function resolveDailyQuestions(username) {
  if (!username) {
    return { questions: [], count: 0, emptyMessage: DAILY_EMPTY_MESSAGE };
  }

  syncDailyQuestionDay(username);

  try {
    const [
      response,
      { unlockedIds, focusLessonId, previousLessonIds, dailyTargetCount },
    ] = await Promise.all([
      fetch(`${API_BASE_URL}/api/education/daily-question-bank`),
      getDailyQuestionContext(),
    ]);

    if (!response.ok) {
      throw new Error('Failed to load question bank');
    }

    const data = await response.json();
    const answeredIds = getAnsweredQuestionIds(username);
    const questionList = Array.isArray(data?.questions) ? data.questions : [];

    if (unlockedIds.size === 0 || !focusLessonId || dailyTargetCount < 2) {
      setDailyQuestionsInStorage(username, []);
      return { questions: [], count: 0, emptyMessage: DAILY_EMPTY_MESSAGE };
    }

    const freshPick = pickDailyQuestionSet(
      questionList,
      answeredIds,
      focusLessonId,
      previousLessonIds,
      dailyTargetCount,
    );

    let dailyQuestions = getDailyQuestionsFromStorage(username);
    const hasInvalidCachedQuestion =
      dailyQuestions.length > 0 &&
      dailyQuestions.some((q) => !unlockedIds.has(q.category));
    const cacheCountMismatch = dailyQuestions.length !== dailyTargetCount;

    if (cacheCountMismatch || hasInvalidCachedQuestion) {
      if (freshPick.length < dailyTargetCount) {
        setDailyQuestionsInStorage(username, []);
        return { questions: [], count: 0, emptyMessage: DAILY_EMPTY_MESSAGE };
      }
      dailyQuestions = freshPick;
      setDailyQuestionsInStorage(username, dailyQuestions);
    } else {
      dailyQuestions = dailyQuestions.filter((q) => !answeredIds.includes(q.id));
    }

    const emptyMessage = dailyQuestions.length === 0 ? DAILY_DONE_MESSAGE : DAILY_EMPTY_MESSAGE;

    return {
      questions: dailyQuestions,
      count: dailyQuestions.length,
      emptyMessage,
    };
  } catch (error) {
    console.error('Failed to resolve daily questions:', error);
    return {
      questions: [],
      count: getDailyUnansweredCount(username),
      emptyMessage: DAILY_EMPTY_MESSAGE,
    };
  }
}
