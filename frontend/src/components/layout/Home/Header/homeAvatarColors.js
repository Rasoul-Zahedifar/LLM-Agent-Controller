// frontend/src/components/layout/Home/Header/homeAvatarColors.js

const AVATAR_PALETTES = [
  { bg: 'linear-gradient(135deg, #0f172a, #1d4ed8)', border: 'rgba(129, 140, 248, 0.9)', text: '#e0f2fe' },
  { bg: 'linear-gradient(135deg, #022c22, #059669)', border: 'rgba(45, 212, 191, 0.9)', text: '#d1fae5' },
  { bg: 'linear-gradient(135deg, #312e81, #7c3aed)', border: 'rgba(167, 139, 250, 0.9)', text: '#ede9fe' },
  { bg: 'linear-gradient(135deg, #451a03, #f97316)', border: 'rgba(251, 191, 36, 0.9)', text: '#fef9c3' },
  { bg: 'linear-gradient(135deg, #1e293b, #0ea5e9)', border: 'rgba(56, 189, 248, 0.9)', text: '#e0f2fe' },
  { bg: 'linear-gradient(135deg, #111827, #ec4899)', border: 'rgba(244, 114, 182, 0.9)', text: '#fdf2f8' },
];

export const getInitialAvatarColors = (name) => {
  if (!name) return AVATAR_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
};
