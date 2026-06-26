// frontend/src/constants/api.constants.js

// In dev, default to same-origin so Vite can proxy /api (works on mobile LAN without hardcoding PC IP).
const configuredApiBase = import.meta.env.VITE_API_BASE_URL;
export const API_BASE_URL =
  configuredApiBase !== undefined && configuredApiBase !== ''
    ? configuredApiBase
    : import.meta.env.DEV
      ? ''
      : 'http://localhost:8000';
