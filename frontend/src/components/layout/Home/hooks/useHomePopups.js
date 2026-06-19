// frontend/src/components/layout/Home/hooks/useHomePopups.js

import { useEffect, useRef, useState } from 'react';
import fetchInstance from '../../../../api/fetchInstance';
import { POPUP_TIMING, SESSION_KEYS } from '../../../../constants/constants';
import { initPopupSession, isReturnVisitToday } from '../../../../utils/sessionTiming';

const today = () => new Date().toDateString();

function sessionElapsedMs() {
  const start = Number(sessionStorage.getItem(SESSION_KEYS.START_AT));
  return Number.isFinite(start) ? Date.now() - start : 0;
}

function autoPopupShownToday(key, username) {
  return Boolean(username) && localStorage.getItem(`${key}_${username}`) === today();
}

function markAutoPopupShownToday(key, username) {
  if (username) localStorage.setItem(`${key}_${username}`, today());
}

/** First visit today: wait 5 min. Return visit same day: show as soon as streak is done. */
function dailyAutoDelayMs() {
  if (isReturnVisitToday()) return 0;
  return Math.max(0, POPUP_TIMING.DAILY_QUESTION_DELAY_MS - sessionElapsedMs());
}

const useHomePopups = ({ username, dailyUnansweredCount, dailyQuestionsReady }) => {
  const [isStreakOpen, setIsStreakOpen] = useState(false);
  const [isDailyQuestionOpen, setIsDailyQuestionOpen] = useState(false);
  const [showJourneyModal, setShowJourneyModal] = useState(false);

  const journeyChecked = useRef(false);
  const timer = useRef(null);
  const blockedRef = useRef(false);

  useEffect(() => {
    if (username) initPopupSession(username);
  }, [username]);

  const blocked = isStreakOpen || isDailyQuestionOpen || showJourneyModal;
  blockedRef.current = blocked;

  useEffect(() => {
    const clearTimer = () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };

    clearTimer();
    if (blocked || !dailyQuestionsReady || !username) return clearTimer;

    const canAutoShowDaily =
      dailyUnansweredCount > 0 && !autoPopupShownToday('daily_question_auto', username);

    if (canAutoShowDaily) {
      const delay = dailyAutoDelayMs();

      if (delay <= 0) {
        setIsDailyQuestionOpen(true);
        markAutoPopupShownToday('daily_question_auto', username);
        return clearTimer;
      }

      timer.current = setTimeout(() => {
        if (blockedRef.current || autoPopupShownToday('daily_question_auto', username)) return;
        setIsDailyQuestionOpen(true);
        markAutoPopupShownToday('daily_question_auto', username);
      }, delay);
      return clearTimer;
    }

    if (!journeyChecked.current && !autoPopupShownToday('journey_popup', username)) {
      timer.current = setTimeout(async () => {
        if (blockedRef.current || journeyChecked.current || autoPopupShownToday('journey_popup', username)) {
          return;
        }
        journeyChecked.current = true;
        try {
          const res = await fetchInstance('/api/journey/check', 'POST');
          if (res.show) {
            setShowJourneyModal(true);
            markAutoPopupShownToday('journey_popup', username);
          }
        } catch (err) {
          console.error('Failed to check journey popup:', err);
          journeyChecked.current = false;
        }
      }, POPUP_TIMING.JOURNEY_IDLE_DELAY_MS);
    }

    return clearTimer;
  }, [blocked, dailyQuestionsReady, dailyUnansweredCount, username]);

  return {
    isStreakOpen,
    isDailyQuestionOpen,
    showJourneyModal,
    onStreakOpen: () => setIsStreakOpen(true),
    onStreakClose: () => setIsStreakOpen(false),
    openDailyQuestion: () => setIsDailyQuestionOpen(true),
    closeDailyQuestion: () => setIsDailyQuestionOpen(false),
    dismissJourney: () => {
      setShowJourneyModal(false);
      markAutoPopupShownToday('journey_popup', username);
    },
  };
};

export default useHomePopups;
