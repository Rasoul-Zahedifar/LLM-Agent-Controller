// frontend/src/components/layout/AdminPanel/AdminHome.jsx

import React, { useState, useEffect } from 'react';
import AdminLogin from './AdminLogin';
import AdminNotifications from './AdminNotifications';
import Dashboard from './Dashboard';
import Users from './Users';
import Monitoring from './Monitoring';
import Forums from './Forums';
import Content from './Content';
import Courses from './Courses';
import Settings from './Settings';
import QuestionBankHub from './QuestionBankHub';
import MaintenanceMode from '../Maintenance/MaintenanceMode';
import { API_BASE_URL } from '../../../constants/api.constants';
import './style/AdminHome.css';

const Admin = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeSection, setActiveSection] = useState(() => {
    // Load active section from localStorage or default to 'dashboard'
    return localStorage.getItem('admin_active_section') || 'dashboard';
  });
  const [userStats, setUserStats] = useState({ user_count: 0 });
  const [users, setUsers] = useState([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const [systemStatus, setSystemStatus] = useState({ system_active: true });

  useEffect(() => {
    // Check if admin is already authenticated
    const adminToken = localStorage.getItem('admin_token');
    if (adminToken) {
      setIsAuthenticated(true);
      loadStats();
      loadUsers();
      loadSystemStatus();
    }
  }, []);

  // Save active section to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('admin_active_section', activeSection);
  }, [activeSection]);

  const loadStats = async () => {
    setLoadingStats(true);
    try {
      const adminToken = localStorage.getItem('admin_token');
      if (!adminToken) {
        console.error('No admin token found');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/admin/stats`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const stats = await response.json();
        setUserStats(stats);
      } else if (response.status === 401) {
        // Token is invalid, logout admin
        console.error('Admin token invalid, logging out');
        handleLogout();
      } else {
        console.error('Failed to load stats:', response.status);
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoadingStats(false);
    }
  };

  const loadUsers = async () => {
    try {
      const adminToken = localStorage.getItem('admin_token');
      if (!adminToken) {
        console.error('No admin token found');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const userList = await response.json();
        setUsers(userList);
      } else if (response.status === 401) {
        // Token is invalid, logout admin
        console.error('Admin token invalid, logging out');
        handleLogout();
      } else {
        console.error('Failed to load users:', response.status);
      }
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  };

  const loadSystemStatus = async () => {
    try {
      const adminToken = localStorage.getItem('admin_token');
      if (!adminToken) {
        console.error('No admin token found');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/admin/system/status`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const status = await response.json();
        setSystemStatus(status);
      } else if (response.status === 401) {
        // Token is invalid, logout admin
        console.error('Admin token invalid, logging out');
        handleLogout();
      } else {
        console.error('Failed to load system status:', response.status);
      }
    } catch (error) {
      console.error('Failed to load system status:', error);
    }
  };

  const handleLogin = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_active_section');
    setIsAuthenticated(false);
    setActiveSection('dashboard');
  };

  if (!isAuthenticated) {
    return <AdminLogin onLogin={handleLogin} />;
  }

  // If system is in maintenance mode, show maintenance page
  if (!systemStatus.system_active) {
    return <MaintenanceMode />;
  }

  const sidebarItems = [
    { id: 'dashboard', label: ' Dashboard', icon: '📊' },
    { id: 'notifications', label: ' Notifications', icon: '📢' },
    { id: 'users', label: ' Users', icon: '👥' },
    { id: 'monitoring', label: ' Monitoring', icon: '📈' },
    { id: 'forums', label: ' Forums', icon: '💬' },
    { id: 'content', label: ' Content Creation', icon: '📝' },
    { id: 'courses', label: ' Courses', icon: '📚' },
    { id: 'question-bank', label: ' Question bank', icon: '📖' },
    { id: 'settings', label: ' Settings', icon: '⚙️' }
  ];

  const renderContent = () => {
    switch (activeSection) {
      case 'notifications':
        return <AdminNotifications />;
      case 'dashboard':
        return <Dashboard userStats={userStats} loadingStats={loadingStats} />;
      case 'users':
        return <Users users={users} onUsersChange={setUsers} />;
      case 'monitoring':
        return <Monitoring />;
      case 'forums':
        return <Forums />;
      case 'content':
        return <Content />;
      case 'courses':
        return <Courses />;
      case 'question-bank':
        return <QuestionBankHub />;
      case 'settings':
        return <Settings />;
      default:
        return <AdminNotifications />;
    }
  };

  return (
    <div className="admin-main-container">
      {/* Sidebar */}
      <div className="admin-sidebar">
        {/* Header */}
        <div className="sidebar-header">
          <h1 className="sidebar-title">
            🔐 Admin Panel
          </h1>
          <p className="sidebar-subtitle">
            System Administration
          </p>
          <div className="sidebar-header-decoration"></div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          {sidebarItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`nav-item ${activeSection === item.id ? 'active' : ''}`}
            >
              <span className="nav-item-icon">
                {item.icon}
              </span>
              <span>
                {item.label}
              </span>
              {activeSection === item.id && (
                <div className="nav-item-overlay"></div>
              )}
            </button>
          ))}
        </nav>

        {/* Logout */}
        <div className="sidebar-logout">
          <button
            onClick={handleLogout}
            className="logout-btn"
          >
            🚪 Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="admin-main-content">
        {renderContent()}
      </div>
    </div>
  );
};

export default Admin;

