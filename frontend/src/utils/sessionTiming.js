// frontend/src/utils/sessionTiming.js

import { SESSION_KEYS } from '../constants/constants';

const today = () => new Date().toDateString();

const visitedKey = (username) => `app_visited_${username}`;

/** Once per browser session: detect first vs return visit today, start timer. */
export function initPopupSession(username) {
  if (sessionStorage.getItem(SESSION_KEYS.POPUP_SESSION_INIT)) return;

  sessionStorage.setItem(SESSION_KEYS.POPUP_SESSION_INIT, '1');

  const isReturn = Boolean(username) && localStorage.getItem(visitedKey(username)) === today();
  sessionStorage.setItem(SESSION_KEYS.RETURN_VISIT, isReturn ? '1' : '0');

  if (username && !isReturn) {
    localStorage.setItem(visitedKey(username), today());
  }

  sessionStorage.setItem(SESSION_KEYS.START_AT, String(Date.now()));
}

export function isReturnVisitToday() {
  return sessionStorage.getItem(SESSION_KEYS.RETURN_VISIT) === '1';
}

export function clearPopupSession() {
  sessionStorage.removeItem(SESSION_KEYS.POPUP_SESSION_INIT);
  sessionStorage.removeItem(SESSION_KEYS.RETURN_VISIT);
  sessionStorage.removeItem(SESSION_KEYS.START_AT);
}
