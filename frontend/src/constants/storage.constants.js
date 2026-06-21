// frontend/src/constants/storage.constants.js

export const STORAGE_KEYS = {
  TOKEN: 'token',
  USER_PROFILE: 'userProfile',
  LAST_CONTROLLER_RATING: 'lastControllerRating',
};

export function clearUserSession() {
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
}
