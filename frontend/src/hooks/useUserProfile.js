// frontend/src/hooks/useUserProfile.js

import { useCallback, useState } from 'react';
import fetchInstance from '../api/fetchInstance';
import { STORAGE_KEYS } from '../constants/constants';

const persistProfile = (profile) => {
  if (!profile) return;
  localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
  if (profile.username) {
    localStorage.setItem(STORAGE_KEYS.USERNAME, profile.username);
  }
};

export const useUserProfile = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchInstance('/api/user/profile');
      setProfile(data);
      persistProfile(data);
      return data;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateProfile = useCallback(async (partial) => {
    setError(null);
    try {
      const data = await fetchInstance('/api/user/profile', 'PUT', partial);
      setProfile(data);
      persistProfile(data);
      return data;
    } catch (err) {
      setError(err);
      throw err;
    }
  }, []);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    setError(null);
    try {
      return await fetchInstance('/api/user/change-password', 'POST', {
        current_password: currentPassword,
        new_password: newPassword,
      });
    } catch (err) {
      setError(err);
      throw err;
    }
  }, []);

  return {
    profile,
    loading,
    error,
    loadProfile,
    updateProfile,
    changePassword,
    setProfile,
  };
};
