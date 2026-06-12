// frontend/src/components/layout/AdminPanel/Dashboard.jsx
import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../../constants/api.constants';
import './style/Dashboard.css';

const Dashboard = ({ userStats, loadingStats }) => {
  const [systemStatus, setSystemStatus] = useState({
    system_active: true,
    total_users: 0,
    active_users: 0,
    inactive_users: 0,
    total_notifications: 0
  });
  const [loadingSystem, setLoadingSystem] = useState(true);

  const getAdminToken = () => localStorage.getItem('admin_token');

  useEffect(() => {
    loadSystemStatus();
  }, []);

  const loadSystemStatus = async () => {
    setLoadingSystem(true);
    try {
      const token = getAdminToken();
      if (!token) {
        console.error('No admin token found');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/admin/system/status`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const status = await response.json();
        setSystemStatus(status);
      } else if (response.status === 401) {
        // Token is invalid, redirect to login
        console.error('Admin token invalid, redirecting to login');
        window.location.href = '/admin';
      }
    } catch (error) {
      console.error('Error loading system status:', error);
    } finally {
      setLoadingSystem(false);
    }
  };

  const toggleSystemStatus = async () => {
    try {
      const token = getAdminToken();
      if (!token) {
        alert('No admin token found');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/admin/system/toggle-status`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const result = await response.json();
        setSystemStatus(prev => ({ ...prev, system_active: result.system_active }));
        alert(result.message);
      } else if (response.status === 401) {
        // Token is invalid, redirect to login
        console.error('Admin token invalid, redirecting to login');
        window.location.href = '/admin';
      } else {
        alert('Error toggling system status');
      }
    } catch (error) {
      console.error('Error toggling system status:', error);
      alert('Error toggling system status');
    }
  };
  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h2 className="dashboard-title">
          📊 Admin Dashboard
        </h2>
        <p className="dashboard-subtitle">
          System overview and statistics
        </p>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-card primary-card">
          <div className="card-icon">👥</div>
          <h3 className="card-title">Total Users</h3>
          <p className="card-value">
            {loadingSystem ? '...' : systemStatus.total_users}
          </p>
          <div className="card-subtitle">
            {loadingSystem ? '' : `${systemStatus.active_users} Active, ${systemStatus.inactive_users} Inactive`}
          </div>
        </div>

        <div className="dashboard-card success-card">
          <div className="card-icon">✅</div>
          <h3 className="card-title">Active Users</h3>
          <p className="card-value">
            {loadingSystem ? '...' : systemStatus.active_users}
          </p>
        </div>

        <div className="dashboard-card warning-card">
          <div className="card-icon">⏸️</div>
          <h3 className="card-title">Inactive Users</h3>
          <p className="card-value">
            {loadingSystem ? '...' : systemStatus.inactive_users}
          </p>
        </div>

        <div className="dashboard-card secondary-card">
          <div className="card-icon">📢</div>
          <h3 className="card-title">Notifications</h3>
          <p className="card-value">
            {loadingSystem ? '...' : systemStatus.total_notifications}
          </p>
        </div>

        <div className="dashboard-card system-card">
          <div className="card-icon">
            {systemStatus.system_active ? '🟢' : '🔴'}
          </div>
          <h3 className="card-title">System Status</h3>
          <p className={`card-status ${systemStatus.system_active ? 'online' : 'maintenance'}`}>
            {systemStatus.system_active ? 'Online' : 'Maintenance'}
          </p>
          <button
            className="system-toggle-btn"
            onClick={toggleSystemStatus}
          >
            {systemStatus.system_active ? '🛑 Disable System' : '✅ Enable System'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
