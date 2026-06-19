export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 20;

export const PASSWORD_REQUIREMENTS_TEXT =
  'Password must be 8-20 characters and include uppercase, lowercase, a number, and a special character.';

const SPECIAL_CHAR_PATTERN = /[!@#$%^&*()_+\-=[\]{}|;:'",.<>?/`~\\]/;

const STRENGTH_LABELS = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];

export const PASSWORD_RULES = [
  {
    id: 'length',
    label: '8-20 characters',
    test: (password) =>
      password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH,
  },
  {
    id: 'upper',
    label: 'One uppercase letter',
    test: (password) => /[A-Z]/.test(password),
  },
  {
    id: 'lower',
    label: 'One lowercase letter',
    test: (password) => /[a-z]/.test(password),
  },
  {
    id: 'digit',
    label: 'One number',
    test: (password) => /\d/.test(password),
  },
  {
    id: 'special',
    label: 'One special character',
    test: (password) => SPECIAL_CHAR_PATTERN.test(password),
  },
];

export function analyzePassword(password) {
  const isIdle = !password;

  const rules = PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: !isIdle && rule.test(password),
    pending: isIdle,
  }));

  const metCount = rules.filter((rule) => rule.met).length;
  const score = metCount / PASSWORD_RULES.length;
  const percent = isIdle ? 0 : Math.round(score * 100);
  const hue = Math.round(score * 120);
  const color = isIdle ? '#94a3b8' : `hsl(${hue}, 72%, 45%)`;

  return {
    rules,
    metCount,
    percent,
    label: isIdle ? 'Waiting for input' : STRENGTH_LABELS[metCount],
    color,
    isIdle,
    isValid: !isIdle && metCount === PASSWORD_RULES.length,
  };
}

export function validateUserPassword(password) {
  if (!password) {
    return PASSWORD_REQUIREMENTS_TEXT;
  }
  return analyzePassword(password).isValid ? null : PASSWORD_REQUIREMENTS_TEXT;
}

export function getApiErrorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const message = detail[0]?.msg;
    if (typeof message === 'string') {
      return message.replace(/^Value error,\s*/i, '');
    }
  }
  return fallback;
}
