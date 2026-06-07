// frontend/src/components/layout/Login/Login.jsx

import React, { useState } from 'react';
import axios from 'axios';
import './Login.css';
import OnboardingFlow from '../../onboarding/OnboardingFlow';
import { API_BASE_URL, STORAGE_KEYS, ROUTES } from '../../../constants/constants';

const Login = () => {
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [registerStep, setRegisterStep] = useState('details');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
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
    setError('');
    resetRegisterState();
  };

  const handleSendCode = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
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
      setError(err.response?.data?.detail || 'Failed to send verification code');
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
      setError(err.response?.data?.detail || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      await axios.post(`${API_BASE_URL}/api/register/send-code`, {
        username: username.trim(),
        email: email.trim(),
        password,
      });
      setSuccess(`New verification code sent to ${email.trim()}`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to resend code');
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

  const handleSubmit = (e) => {
    if (isRegister) {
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

  const getSubmitLabel = () => {
    if (loading) return 'Processing...';
    if (!isRegister) return 'Login';
    return registerStep === 'details' ? 'Send Verification Code' : 'Verify & Create Account';
  };

  return (
    <>
      <div className="login-container">
        <div className="login-card">
          <h2 className="login-title">
            {isRegister ? (registerStep === 'verify' ? 'Verify Email' : 'Register') : 'Login'}
          </h2>
          <form onSubmit={handleSubmit} className="login-form">
            {isRegister ? (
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
            {(isRegister && registerStep === 'details') || !isRegister ? (
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="login-input"
              />
            ) : null}
            {error && <p className="login-error">{error}</p>}
            {success && <p className="login-success">{success}</p>}
            <button type="submit" disabled={loading} className="login-button">
              {getSubmitLabel()}
            </button>
          </form>
          <p className="login-toggle">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <span onClick={toggleMode} className="login-link">
              {isRegister ? 'Login' : 'Register'}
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
