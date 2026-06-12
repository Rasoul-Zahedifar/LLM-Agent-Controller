// frontend/src/components/layout/Login/Login.jsx

import React, { useState } from 'react';
import axios from 'axios';
import './Login.css'; 
import OnboardingFlow from '../../onboarding/OnboardingFlow';
import { API_BASE_URL } from '../../../constants/api.constants';
import { ROUTES } from '../../../constants/routes.constants';
import { STORAGE_KEYS } from '../../../constants/storage.constants';

const Login = () => {
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false); 

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = isRegister ? '/register' : '/login';
      const payload = isRegister
        ? {
            username: username.trim(),
            email: email.trim(),
            password,
          }
        : {
            identifier: identifier.trim(),
            password,
          };
      const response = await axios.post(`${API_BASE_URL}/api${endpoint}`, payload);
      
      if (isRegister) {
        alert('User registered successfully! Now login.');
        setUsername('');
        setEmail('');
        setPassword('');
        setIsRegister(false);
      } else {
        const token = response.data.access_token;
        localStorage.setItem(STORAGE_KEYS.TOKEN, token);
        
        // Fetch profile immediately after login
        try {
          const profileResponse = await axios.get(`${API_BASE_URL}/api/user/profile`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          
          const user = profileResponse.data;
          localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(user)); // Store profile for app-wide use
          
          // Show onboarding if user hasn't completed it (missing grade_level)
          if (!user.grade_level) {
            setNeedsOnboarding(true);
            setShowOnboarding(true);
          } else {
            window.location.href = ROUTES.HOME;
          }
        } catch (err) {
          // If profile fetch fails, just redirect to home
          console.error('Failed to fetch user profile:', err);
          window.location.href = ROUTES.HOME;
        }
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'An error occurred');
    } finally {
      setLoading(false);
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
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      setShowOnboarding(false);
      window.location.href = ROUTES.HOME;
    } catch (err) {
      console.error('Failed to update profile:', err);
      // Still redirect even if update fails
      window.location.href = ROUTES.HOME;
    }
  };

  const handleOnboardingSkip = () => {
    setShowOnboarding(false);
    window.location.href = ROUTES.HOME;
  };

  return (
    <>
      <div className="login-container">
        <div className="login-card">
          <h2 className="login-title">{isRegister ? 'Register' : 'Login'}</h2>
          <form onSubmit={handleSubmit} className="login-form">
            {isRegister ? (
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
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="login-input"
            />
            {error && <p className="login-error">{error}</p>}
            <button type="submit" disabled={loading} className="login-button">
              {loading ? 'Processing...' : (isRegister ? 'Register' : 'Login')}
            </button>
          </form>
          <p className="login-toggle">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <span onClick={() => setIsRegister(!isRegister)} className="login-link">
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
