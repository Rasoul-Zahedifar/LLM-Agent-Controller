// frontend/src/components/layout/Login/Login.jsx

import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import './Login.css';
import OnboardingFlow from '../../onboarding/OnboardingFlow';
import { API_BASE_URL, STORAGE_KEYS, ROUTES } from '../../../constants/constants';
import { APP_NAME } from '../../../utils/documentTitle';
import {
  getApiErrorMessage,
  PASSWORD_MAX_LENGTH,
  validateUserPassword,
} from '../../../utils/passwordValidation';
import PasswordStrengthMeter from './PasswordStrengthMeter';
import VerificationCodeInput from './VerificationCodeInput';

const APP_LOGO_URL = '/assets/static/appUI/logo192.png';

const LoginBrand = () => (
  <div className="login-brand">
    <div className="login-brand-icon-wrap">
      <img src={APP_LOGO_URL} alt={APP_NAME} className="login-brand-icon" width={72} height={72} />
    </div>
  </div>
);

const LoginFeedback = ({ type, children }) => (
  <p
    className={`login-feedback login-feedback--${type}`}
    role={type === 'error' ? 'alert' : 'status'}
  >
    <span className="login-feedback-icon" aria-hidden="true">
      {type === 'error' ? '×' : '✓'}
    </span>
    <span>{children}</span>
  </p>
);

const PasswordVisibilityIcon = ({ visible }) => (
  <svg className="login-password-toggle-icon" viewBox="0 0 24 24" aria-hidden="true">
    {visible ? (
      <>
        <path
          d="M3 3l18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M10.58 10.58A2 2 0 0012 14a2 2 0 001.42-.58M6.23 6.23C4.74 7.36 3.55 9 2.75 11c1.73 4.39 6 7 9.25 7 1.55 0 3.18-.52 4.68-1.45M9.88 5.09A10.3 10.3 0 0112 5c3.25 0 7.52 2.61 9.25 7-.46 1.16-1.14 2.18-1.98 3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ) : (
      <>
        <path
          d="M2.75 12C4.48 7.61 8.75 5 12 5s7.52 2.61 9.25 7c-1.73 4.39-6 7-9.25 7S4.48 16.39 2.75 12z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <circle
          cx="12"
          cy="12"
          r="2.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        />
      </>
    )}
  </svg>
);

const PasswordField = ({
  value,
  onChange,
  placeholder,
  autoComplete = 'current-password',
  maxLength,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="login-password-field">
      <input
        type={visible ? 'text' : 'password'}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required
        maxLength={maxLength}
        className="login-input login-password-input"
        autoComplete={autoComplete}
      />
      <button
        type="button"
        className="login-password-toggle"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
      >
        <PasswordVisibilityIcon visible={visible} />
      </button>
    </div>
  );
};

const Login = () => {
  const initialResetToken = new URLSearchParams(window.location.search).get('reset_token') || '';
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [registerStep, setRegisterStep] = useState('details');
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetTokenStatus, setResetTokenStatus] = useState(initialResetToken ? 'checking' : 'idle');
  const [resetTokenMessage, setResetTokenMessage] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [isResetPassword, setIsResetPassword] = useState(Boolean(initialResetToken));
  const [showOnboarding, setShowOnboarding] = useState(false);
  const containerRef = useRef(null);

  const resetRegisterState = () => {
    setUsername('');
    setEmail('');
    setPassword('');
    setVerificationCode('');
    setRegisterStep('details');
    setSuccess('');
  };

  const toggleMode = () => {
    setIsRegister(!isRegister);
    setIsForgotPassword(false);
    setIsResetPassword(false);
    setResetToken('');
    setResetTokenStatus('idle');
    setResetTokenMessage('');
    setError('');
    resetRegisterState();
  };

  const showLoginForm = () => {
    setIsRegister(false);
    setIsForgotPassword(false);
    setIsResetPassword(false);
    setResetToken('');
    setResetTokenStatus('idle');
    setResetTokenMessage('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setSuccess('');
    window.history.replaceState({}, '', ROUTES.LOGIN);
  };

  const showForgotPasswordForm = () => {
    setIsRegister(false);
    setIsForgotPassword(true);
    setIsResetPassword(false);
    setResetTokenStatus('idle');
    setResetTokenMessage('');
    setResetEmail(identifier.includes('@') ? identifier.trim() : '');
    setError('');
    setSuccess('');
  };

  useEffect(() => {
    if (!isResetPassword || !resetToken) return;

    let isMounted = true;
    setResetTokenStatus('checking');
    setResetTokenMessage('');
    setError('');

    axios
      .get(`${API_BASE_URL}/api/password/reset/validate`, {
        params: { token: resetToken },
      })
      .then((response) => {
        if (!isMounted) return;
        if (response.data.valid) {
          setResetTokenStatus('valid');
          setResetTokenMessage('');
        } else {
          setResetTokenStatus('invalid');
          setResetTokenMessage(response.data.message || 'This password reset link is no longer valid.');
        }
      })
      .catch((err) => {
        if (isMounted) {
          setResetTokenStatus('invalid');
          setResetTokenMessage(err.response?.data?.detail || 'Unable to check this password reset link right now.');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isResetPassword, resetToken]);

  const handleSendCode = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const passwordError = validateUserPassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setLoading(true);

    try {
      await axios.post(`${API_BASE_URL}/api/register/send-code`, {
        username: username.trim(),
        email: email.trim(),
        password,
      });
      setRegisterStep('verify');
      setSuccess(`Verification code sent to ${email.trim()}`);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to send verification code'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (verificationCode.trim().length !== 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setLoading(true);

    try {
      await axios.post(`${API_BASE_URL}/api/register/verify`, {
        email: email.trim(),
        code: verificationCode.trim(),
      });
      setIdentifier(username.trim() || email.trim());
      setPassword('');
      setVerificationCode('');
      setError('');
      setSuccess('');
      setRegisterStep('success');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Verification failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    setError('');
    setSuccess('');

    const passwordError = validateUserPassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setLoading(true);

    try {
      await axios.post(`${API_BASE_URL}/api/register/send-code`, {
        username: username.trim(),
        email: email.trim(),
        password,
      });
      setSuccess(`New verification code sent to ${email.trim()}`);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to resend code'));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/login`, {
        identifier: identifier.trim(),
        password,
      });

      const token = response.data.access_token;
      localStorage.setItem(STORAGE_KEYS.TOKEN, token);

      try {
        const profileResponse = await axios.get(`${API_BASE_URL}/api/user/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const user = profileResponse.data;
        localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(user));
        if (user.username) {
          localStorage.setItem('username', user.username);
        }

        if (!user.grade_level) {
          setShowOnboarding(true);
        } else {
          window.location.href = ROUTES.HOME;
        }
      } catch (err) {
        console.error('Failed to fetch user profile:', err);
        window.location.href = ROUTES.HOME;
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/password/forgot`, {
        email: resetEmail.trim(),
      });
      setSuccess(response.data.message);
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to send password reset email right now');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (resetTokenStatus !== 'valid') {
      setError('This password reset link is no longer valid.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    const passwordError = validateUserPassword(newPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/password/reset`, {
        token: resetToken,
        new_password: newPassword,
      });
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setResetToken('');
      setResetTokenStatus('idle');
      setResetTokenMessage('');
      setIsResetPassword(false);
      setIsForgotPassword(false);
      setIsRegister(false);
      window.history.replaceState({}, '', ROUTES.LOGIN);
      setSuccess(response.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to reset password'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    if (isForgotPassword) {
      handleForgotPassword(e);
    } else if (isResetPassword) {
      handleResetPassword(e);
    } else if (isRegister) {
      if (registerStep === 'details') {
        handleSendCode(e);
      } else {
        handleVerifyAndRegister(e);
      }
    } else {
      handleLogin(e);
    }
  };

  const handleOnboardingComplete = async (data) => {
    try {
      const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
      await axios.put(
        `${API_BASE_URL}/api/user/profile`,
        {
          grade_level: data.gradeLevel,
          courses: data.courses,
          interests: data.interests,
          avatar_3d_male: data.avatar_3d_male || undefined,
          avatar_3d_female: data.avatar_3d_female || undefined,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setShowOnboarding(false);
      window.location.href = ROUTES.HOME;
    } catch (err) {
      console.error('Failed to update profile:', err);
      window.location.href = ROUTES.HOME;
    }
  };

  const showLoginAfterRegister = () => {
    resetRegisterState();
    setIsRegister(false);
    setError('');
    setSuccess('');
  };

  useEffect(() => {
    if (!isRegister || registerStep !== 'success') return;
    containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [isRegister, registerStep]);

  const handleOnboardingSkip = () => {
    setShowOnboarding(false);
    window.location.href = ROUTES.HOME;
  };

  const renderRegisterForm = () => {
    if (registerStep === 'verify') {
      return (
        <>
          <VerificationCodeInput
            value={verificationCode}
            onChange={setVerificationCode}
            disabled={loading}
          />
          <div className="verify-actions">
            <button
              type="button"
              onClick={() => setRegisterStep('details')}
              className="verify-action-btn"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleResendCode}
              disabled={loading}
              className="verify-action-btn verify-action-btn--accent"
            >
              Resend code
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          className="login-input"
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="login-input"
        />
      </>
    );
  };

  const renderForgotPasswordForm = () => (
    <input
      type="email"
      placeholder="Email"
      value={resetEmail}
      onChange={(e) => setResetEmail(e.target.value)}
      required
      className="login-input"
      autoComplete="email"
    />
  );

  const renderResetPasswordForm = () => {
    if (resetTokenStatus === 'checking') {
      return <p className="login-verify-hint">Checking password reset link...</p>;
    }

    if (resetTokenStatus === 'invalid') {
      return (
        <p className="login-verify-hint">
          {resetTokenMessage || 'Please request a new password reset link.'}
        </p>
      );
    }

    return (
      <>
        <PasswordField
          placeholder="New password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          maxLength={PASSWORD_MAX_LENGTH}
          autoComplete="new-password"
        />
        <PasswordStrengthMeter
          password={newPassword}
          confirmPassword={confirmPassword}
          showConfirmMatch
        />
        <PasswordField
          placeholder="Confirm new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          maxLength={PASSWORD_MAX_LENGTH}
          autoComplete="new-password"
        />
      </>
    );
  };

  const getSubmitLabel = () => {
    if (loading) return 'Processing...';
    if (isResetPassword && resetTokenStatus === 'checking') return 'Checking Link...';
    if (isForgotPassword) return 'Send Reset Link';
    if (isResetPassword) return 'Reset Password';
    if (!isRegister) return 'Login';
    return registerStep === 'details' ? 'Send Verification Code' : 'Verify & Create Account';
  };

  const getTitle = () => {
    if (isRegister && registerStep === 'success') return 'Account Created';
    if (isForgotPassword) return 'Forgot Password';
    if (isResetPassword) return 'Reset Password';
    if (isRegister) return registerStep === 'verify' ? 'Verify Email' : 'Create Account';
    return 'Welcome Back';
  };

  const getSubtitle = () => {
    if (isRegister && registerStep === 'success') {
      return 'Your account is ready. Sign in to continue.';
    }
    if (isForgotPassword) return 'Enter your email and we will send you a reset link.';
    if (isResetPassword) {
      if (resetTokenStatus === 'checking') return 'Validating your reset link...';
      if (resetTokenStatus === 'invalid') return 'This link is no longer valid.';
      return 'Choose a strong new password for your account.';
    }
    if (isRegister) {
      return registerStep === 'verify'
        ? email.trim()
        : 'Sign up to get started in seconds.';
    }
    return 'Sign in to continue to your workspace.';
  };

  const isRegisterSuccess = isRegister && registerStep === 'success';
  const isExpandedCard =
    (isRegister && registerStep === 'details') ||
    (isResetPassword && resetTokenStatus === 'valid');

  return (
    <>
      <div className="login-container" ref={containerRef}>
        <div className="login-bg" aria-hidden="true" />
        <div className={`login-card${isExpandedCard ? ' login-card--expanded' : ''}${isRegisterSuccess ? ' login-card--success' : ''}`}>
          <header className="login-header">
            <LoginBrand />
            <h1 className="login-title">{getTitle()}</h1>
            <p className={`login-subtitle${isRegister && registerStep === 'verify' ? ' login-subtitle--email' : ''}`}>
              {getSubtitle()}
            </p>
          </header>
          {isRegisterSuccess ? (
            <div className="login-success-state">
              <div className="login-success-badge" aria-hidden="true">
                ✓
              </div>
              <p className="login-success-message">
                You have successfully created your account.
              </p>
              <button type="button" onClick={showLoginAfterRegister} className="login-button">
                Sign in
              </button>
            </div>
          ) : (
            <>
          <form
            onSubmit={handleSubmit}
            className={`login-form${isRegister && registerStep === 'verify' ? ' login-form--verify' : ''}`}
          >
            {isResetPassword ? (
              renderResetPasswordForm()
            ) : isForgotPassword ? (
              renderForgotPasswordForm()
            ) : isRegister ? (
              renderRegisterForm()
            ) : (
              <input
                type="text"
                placeholder="Username or Email"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                className="login-input"
              />
            )}
            {((isRegister && registerStep === 'details') || (!isRegister && !isForgotPassword && !isResetPassword)) ? (
              <>
                <PasswordField
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  maxLength={PASSWORD_MAX_LENGTH}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                />
                {isRegister && registerStep === 'details' ? (
                  <PasswordStrengthMeter password={password} />
                ) : null}
              </>
            ) : null}
            {!isRegister && !isForgotPassword && !isResetPassword ? (
              <button type="button" onClick={showForgotPasswordForm} className="login-forgot">
                Forgot password?
              </button>
            ) : null}
            {error ? <LoginFeedback type="error">{error}</LoginFeedback> : null}
            {success ? <LoginFeedback type="success">{success}</LoginFeedback> : null}
            {!(isResetPassword && resetTokenStatus !== 'valid') ? (
              <button type="submit" disabled={loading} className="login-button">
                {getSubmitLabel()}
              </button>
            ) : null}
          </form>
          <footer className="login-footer">
            <p className="login-toggle">
              {isForgotPassword || isResetPassword ? 'Remember your password?' : isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button
                type="button"
                onClick={isForgotPassword || isResetPassword ? showLoginForm : toggleMode}
                className="login-link"
              >
                {isForgotPassword || isResetPassword ? 'Sign in' : isRegister ? 'Sign in' : 'Create account'}
              </button>
            </p>
          </footer>
            </>
          )}
        </div>
      </div>

      <OnboardingFlow
        isOpen={showOnboarding}
        onComplete={handleOnboardingComplete}
        onSkip={handleOnboardingSkip}
      />
    </>
  );
};

export default Login;
