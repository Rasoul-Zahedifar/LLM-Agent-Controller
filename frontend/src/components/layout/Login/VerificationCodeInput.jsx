import React, { useRef } from 'react';

const CODE_LENGTH = 6;

const VerificationCodeInput = ({ value, onChange, disabled = false }) => {
  const inputsRef = useRef([]);

  const updateCode = (next) => {
    onChange(next.replace(/\D/g, '').slice(0, CODE_LENGTH));
  };

  const focusInput = (index) => {
    inputsRef.current[index]?.focus();
  };

  const handleChange = (index, event) => {
    const digit = event.target.value.replace(/\D/g, '').slice(-1);
    const chars = Array.from({ length: CODE_LENGTH }, (_, i) => value[i] || '');
    chars[index] = digit;
    updateCode(chars.join(''));

    if (digit && index < CODE_LENGTH - 1) {
      focusInput(index + 1);
    }
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !value[index] && index > 0) {
      focusInput(index - 1);
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      focusInput(index - 1);
    }
    if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      focusInput(index + 1);
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (!pasted) return;
    updateCode(pasted);
    focusInput(Math.min(pasted.length, CODE_LENGTH - 1));
  };

  return (
    <div className="verify-code" onPaste={handlePaste}>
      {Array.from({ length: CODE_LENGTH }, (_, index) => (
        <input
          key={index}
          ref={(element) => {
            inputsRef.current[index] = element;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          autoFocus={index === 0}
          maxLength={1}
          value={value[index] || ''}
          disabled={disabled}
          className="verify-code-input"
          aria-label={`Verification digit ${index + 1}`}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onFocus={(event) => event.target.select()}
        />
      ))}
    </div>
  );
};

export default VerificationCodeInput;
