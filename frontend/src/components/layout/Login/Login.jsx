// frontend/src/components/layout/Login/Login.jsx

import React, { useEffect, useState } from 'react';
import axios from 'axios';
import './Login.css';
import OnboardingFlow from '../../onboarding/OnboardingFlow';
import { API_BASE_URL, STORAGE_KEYS, ROUTES } from '../../../constants/constants';
import {
  getApiErrorMessage,
  PASSWORD_MAX_LENGTH,
  validateUserPassword,
} from '../../../utils/passwordValidation';
import PasswordStrengthMeter from './PasswordStrengthMeter';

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
      >
        {visible ? 'Hide' : 'Show'}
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
    setLoading(true);

    try {
      await axios.post(`${API_BASE_URL}/api/register/verify`, {
        email: email.trim(),
        code: verificationCode.trim(),
      });
      resetRegisterState();
      setIsRegister(false);
      setSuccess('Account created! You can now log in.');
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

  const handleOnboardingSkip = () => {
    setShowOnboarding(false);
    window.location.href = ROUTES.HOME;
  };

  const renderRegisterForm = () => {
    if (registerStep === 'verify') {
      return (
        <>
          <p className="login-verify-hint">
            Enter the 6-digit code sent to <strong>{email.trim()}</strong>
          </p>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            placeholder="Verification code"
            value={verificationCode}
            onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
            required
            className="login-input login-code-input"
            autoComplete="one-time-code"
          />
          <button type="button" onClick={handleResendCode} disabled={loading} className="login-resend">
            Resend code
          </button>
          <button type="button" onClick={() => setRegisterStep('details')} className="login-back">
            Back
          </button>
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
    if (isForgotPassword) return 'Forgot Password';
    if (isResetPassword) return 'Reset Password';
    if (isRegister) return registerStep === 'verify' ? 'Verify Email' : 'Register';
    return 'Login';
  };

  return (
    <>
      <div className="login-container">
        <div className="login-card">
          <h2 className="login-title">{getTitle()}</h2>
          <form onSubmit={handleSubmit} className="login-form">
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
            {error && <p className="login-error">{error}</p>}
            {success && <p className="login-success">{success}</p>}
            {!(isResetPassword && resetTokenStatus !== 'valid') ? (
              <button type="submit" disabled={loading} className="login-button">
                {getSubmitLabel()}
              </button>
            ) : null}
          </form>
          <p className="login-toggle">
            {isForgotPassword || isResetPassword ? 'Remember your password?' : isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <span onClick={isForgotPassword || isResetPassword ? showLoginForm : toggleMode} className="login-link">
              {isForgotPassword || isResetPassword ? 'Login' : isRegister ? 'Login' : 'Register'}
            </span>
          </p>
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
