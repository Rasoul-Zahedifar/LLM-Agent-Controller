import React, { useMemo } from 'react';
import { analyzePassword } from '../../../utils/passwordValidation';
import './PasswordStrengthMeter.css';

const getRuleClassName = (rule) => {
  if (rule.met) return 'pwd-rule pwd-rule--met';
  if (rule.pending) return 'pwd-rule pwd-rule--pending';
  return 'pwd-rule pwd-rule--unmet';
};

const getRuleIcon = (rule) => {
  if (rule.met) return '✓';
  if (rule.pending) return '○';
  return '×';
};

const PasswordStrengthMeter = ({ password, confirmPassword, showConfirmMatch = false }) => {
  const strength = useMemo(() => analyzePassword(password), [password]);
  const hasConfirmInput = confirmPassword?.length > 0;
  const passwordsMatch = hasConfirmInput && password === confirmPassword;

  const matchClassName = !hasConfirmInput
    ? 'pwd-match pwd-match--idle'
    : passwordsMatch
      ? 'pwd-match pwd-match--ok'
      : 'pwd-match pwd-match--bad';

  const matchText = !hasConfirmInput
    ? 'Re-enter password below to confirm'
    : passwordsMatch
      ? 'Passwords match'
      : 'Passwords do not match';

  return (
    <div className="pwd-strength" aria-live="polite">
      <div className="pwd-strength-header">
        <span className="pwd-strength-title">Password Strength</span>
        <span className="pwd-strength-label" style={{ color: strength.color }}>
          {strength.label}
        </span>
      </div>

      <div
        className="pwd-strength-track"
        role="progressbar"
        aria-valuenow={strength.percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="pwd-strength-fill"
          style={{ width: `${strength.percent}%`, backgroundColor: strength.color }}
        />
      </div>

      <ul className="pwd-strength-rules">
        {strength.rules.map((rule) => (
          <li key={rule.id} className={getRuleClassName(rule)}>
            <span className="pwd-rule-icon" aria-hidden="true">
              {getRuleIcon(rule)}
            </span>
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>

      {showConfirmMatch ? (
        <p className={matchClassName}>
          {!hasConfirmInput ? null : (
            <span className="pwd-match-icon" aria-hidden="true">
              {passwordsMatch ? '✓' : '×'}
            </span>
          )}
          <span>{matchText}</span>
        </p>
      ) : null}
    </div>
  );
};

export default PasswordStrengthMeter;
