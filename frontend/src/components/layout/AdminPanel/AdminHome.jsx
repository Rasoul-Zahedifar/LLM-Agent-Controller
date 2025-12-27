// frontend/src/components/layout/AdminPanel/AdminHome.jsx

import React, { useState, useEffect } from 'react';
import AdminLogin from './AdminLogin';
import AdminNotifications from './AdminNotifications';
import fetchInstance from '../../../api/fetchInstance';

const Admin = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeSection, setActiveSection] = useState('notifications');
  const [userStats, setUserStats] = useState({ user_count: 0 });
  const [users, setUsers] = useState([]);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    // Check if admin is already authenticated
    const adminToken = localStorage.getItem('admin_token');
    if (adminToken) {
      setIsAuthenticated(true);
      loadStats();
      loadUsers();
    }
  }, []);

  const loadStats = async () => {
    setLoadingStats(true);
    try {
      const adminToken = localStorage.getItem('admin_token');
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/admin/stats`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const stats = await response.json();
        setUserStats(stats);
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
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/admin/users`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const userList = await response.json();
        setUsers(userList);
      } else {
        console.error('Failed to load users:', response.status);
      }
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  };

  const handleLogin = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    setIsAuthenticated(false);
    setActiveSection('notifications');
  };

  if (!isAuthenticated) {
    return <AdminLogin onLogin={handleLogin} />;
  }

  const sidebarItems = [
    { id: 'dashboard', label: '📊 Dashboard', icon: '📊' },
    { id: 'notifications', label: '📢 Notifications', icon: '📢' },
    { id: 'users', label: '👥 Users', icon: '👥' },
    { id: 'monitoring', label: '📈 Monitoring', icon: '📈' },
    { id: 'settings', label: '⚙️ Settings', icon: '⚙️' }
  ];

  const renderContent = () => {
    switch (activeSection) {
      case 'notifications':
        return <AdminNotifications />;
      case 'dashboard':
        return (
          <div style={{ padding: '24px' }}>
            <div style={{ marginBottom: '32px' }}>
              <h2 style={{
                color: 'white',
                margin: '0 0 8px 0',
                fontSize: '28px',
                fontWeight: '800',
                letterSpacing: '-0.5px'
              }}>
                📊 Admin Dashboard
              </h2>
              <p style={{
                color: 'rgba(255, 255, 255, 0.7)',
                margin: 0,
                fontSize: '16px'
              }}>
                System overview and statistics
              </p>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '24px'
            }}>
              <div style={{
                background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.15) 0%, rgba(118, 75, 162, 0.1) 100%)',
                border: '1px solid rgba(102, 126, 234, 0.3)',
                borderRadius: '16px',
                padding: '24px',
                textAlign: 'center',
                position: 'relative',
                overflow: 'hidden'
              }}>
                <div style={{
                  fontSize: '56px',
                  marginBottom: '16px',
                  filter: 'drop-shadow(0 4px 12px rgba(102, 126, 234, 0.3))'
                }}>
                  👥
                </div>
                <h3 style={{
                  color: 'white',
                  margin: '0 0 8px 0',
                  fontSize: '18px',
                  fontWeight: '700'
                }}>
                  Total Users
                </h3>
                <p style={{
                  color: 'rgba(186, 230, 253, 0.9)',
                  margin: 0,
                  fontSize: '32px',
                  fontWeight: '900',
                  textShadow: '0 2px 8px rgba(102, 126, 234, 0.5)'
                }}>
                  {loadingStats ? '...' : userStats.user_count}
                </p>
                <div style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: '4px',
                  background: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)',
                  borderRadius: '0 0 16px 16px'
                }}></div>
              </div>

              <div style={{
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: '12px',
                padding: '20px',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '48px', marginBottom: '10px' }}>📢</div>
                <h3 style={{ color: 'white', margin: '0 0 5px 0' }}>Notifications Sent</h3>
                <p style={{ color: 'rgba(255, 255, 255, 0.7)', margin: 0, fontSize: '24px', fontWeight: 'bold' }}>
                  --</p>
              </div>

              <div style={{
                background: 'rgba(245, 101, 101, 0.1)',
                border: '1px solid rgba(245, 101, 101, 0.3)',
                borderRadius: '12px',
                padding: '20px',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '48px', marginBottom: '10px' }}>⚡</div>
                <h3 style={{ color: 'white', margin: '0 0 5px 0' }}>System Status</h3>
                <p style={{ color: '#10b981', margin: 0, fontSize: '18px', fontWeight: 'bold' }}>
                  Online</p>
              </div>
            </div>
          </div>
        );
      case 'users':
        return (
          <div style={{ padding: '24px' }}>
            <div style={{ marginBottom: '32px' }}>
              <h2 style={{
                color: 'white',
                margin: '0 0 8px 0',
                fontSize: '28px',
                fontWeight: '800',
                letterSpacing: '-0.5px'
              }}>
                👥 User Management
              </h2>
              <p style={{
                color: 'rgba(255, 255, 255, 0.7)',
                margin: 0,
                fontSize: '16px'
              }}>
                Manage system users ({users.length} total)
              </p>
            </div>

            <div style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '16px',
              overflow: 'hidden'
            }}>
              <div style={{
                padding: '20px 24px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                background: 'rgba(102, 126, 234, 0.1)'
              }}>
                <h3 style={{
                  color: 'white',
                  margin: 0,
                  fontSize: '18px',
                  fontWeight: '700'
                }}>
                  Registered Users
                </h3>
              </div>

              <div style={{ maxHeight: '600px', overflowY: 'auto' }}>
                {users.length === 0 ? (
                  <div style={{
                    padding: '40px',
                    textAlign: 'center',
                    color: 'rgba(255, 255, 255, 0.6)'
                  }}>
                    Loading users...
                  </div>
                ) : (
                  users.map((user, index) => (
                    <div
                      key={user.id}
                      style={{
                        padding: '16px 24px',
                        borderBottom: index < users.length - 1 ? '1px solid rgba(255, 255, 255, 0.08)' : 'none',
                        transition: 'background-color 0.2s ease',
                        cursor: 'pointer'
                      }}
                      onMouseEnter={(e) => {
                        e.target.style.background = 'rgba(255, 255, 255, 0.05)';
                      }}
                      onMouseLeave={(e) => {
                        e.target.style.background = 'transparent';
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            marginBottom: '4px'
                          }}>
                            <span style={{
                              fontSize: '20px',
                              opacity: 0.8
                            }}>
                              👤
                            </span>
                            <h4 style={{
                              color: 'white',
                              margin: 0,
                              fontSize: '16px',
                              fontWeight: '600'
                            }}>
                              {user.username}
                            </h4>
                          </div>

                          <div style={{
                            display: 'flex',
                            gap: '16px',
                            marginTop: '8px',
                            flexWrap: 'wrap'
                          }}>
                            <span style={{
                              color: 'rgba(186, 230, 253, 0.8)',
                              fontSize: '13px',
                              fontWeight: '500'
                            }}>
                              📚 Courses: {user.courses ? user.courses.length : 0}
                            </span>

                            <span style={{
                              color: 'rgba(186, 230, 253, 0.8)',
                              fontSize: '13px',
                              fontWeight: '500'
                            }}>
                              📅 Joined: {new Date(user.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <div style={{
                          padding: '6px 12px',
                          background: 'rgba(16, 185, 129, 0.1)',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                          borderRadius: '20px',
                          fontSize: '12px',
                          fontWeight: '600',
                          color: '#10b981'
                        }}>
                          Active
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      case 'monitoring':
        return (
          <div style={{ padding: '24px' }}>
            <div style={{ marginBottom: '32px' }}>
              <h2 style={{
                color: 'white',
                margin: '0 0 8px 0',
                fontSize: '28px',
                fontWeight: '800',
                letterSpacing: '-0.5px'
              }}>
                📈 System Monitoring
              </h2>
              <p style={{
                color: 'rgba(255, 255, 255, 0.7)',
                margin: 0,
                fontSize: '16px'
              }}>
                Real-time system performance and analytics
              </p>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '24px'
            }}>
              <div style={{
                background: 'linear-gradient(135deg, rgba(245, 101, 101, 0.15) 0%, rgba(220, 38, 38, 0.1) 100%)',
                border: '1px solid rgba(245, 101, 101, 0.3)',
                borderRadius: '16px',
                padding: '24px',
                textAlign: 'center'
              }}>
                <div style={{
                  fontSize: '56px',
                  marginBottom: '16px'
                }}>
                  🔴
                </div>
                <h3 style={{
                  color: 'white',
                  margin: '0 0 8px 0',
                  fontSize: '18px',
                  fontWeight: '700'
                }}>
                  Server Status
                </h3>
                <p style={{
                  color: '#fca5a5',
                  margin: 0,
                  fontSize: '16px',
                  fontWeight: '600'
                }}>
                  Online
                </p>
              </div>

              <div style={{
                background: 'linear-gradient(135deg, rgba(251, 191, 36, 0.15) 0%, rgba(245, 158, 11, 0.1) 100%)',
                border: '1px solid rgba(251, 191, 36, 0.3)',
                borderRadius: '16px',
                padding: '24px',
                textAlign: 'center'
              }}>
                <div style={{
                  fontSize: '56px',
                  marginBottom: '16px'
                }}>
                  ⚡
                </div>
                <h3 style={{
                  color: 'white',
                  margin: '0 0 8px 0',
                  fontSize: '18px',
                  fontWeight: '700'
                }}>
                  Response Time
                </h3>
                <p style={{
                  color: '#fbbf24',
                  margin: 0,
                  fontSize: '24px',
                  fontWeight: '900'
                }}>
                  120ms
                </p>
              </div>
            </div>
          </div>
        );
      case 'settings':
        return (
          <div style={{ padding: '24px' }}>
            <div style={{ marginBottom: '32px' }}>
              <h2 style={{
                color: 'white',
                margin: '0 0 8px 0',
                fontSize: '28px',
                fontWeight: '800',
                letterSpacing: '-0.5px'
              }}>
                ⚙️ Admin Settings
              </h2>
              <p style={{
                color: 'rgba(255, 255, 255, 0.7)',
                margin: 0,
                fontSize: '16px'
              }}>
                Configure system preferences and security
              </p>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
              gap: '24px'
            }}>
              <div style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '16px',
                padding: '24px'
              }}>
                <h3 style={{
                  color: 'white',
                  margin: '0 0 16px 0',
                  fontSize: '18px',
                  fontWeight: '700'
                }}>
                  🔐 Security Settings
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    color: 'white',
                    cursor: 'pointer'
                  }}>
                    <span>Enable Two-Factor Auth</span>
                    <input type="checkbox" style={{ width: '18px', height: '18px' }} />
                  </label>

                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    color: 'white',
                    cursor: 'pointer'
                  }}>
                    <span>Session Timeout (minutes)</span>
                    <input
                      type="number"
                      defaultValue="60"
                      style={{
                        width: '80px',
                        padding: '4px 8px',
                        background: 'rgba(255, 255, 255, 0.1)',
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        borderRadius: '6px',
                        color: 'white',
                        textAlign: 'center'
                      }}
                    />
                  </label>
                </div>
              </div>

              <div style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '16px',
                padding: '24px'
              }}>
                <h3 style={{
                  color: 'white',
                  margin: '0 0 16px 0',
                  fontSize: '18px',
                  fontWeight: '700'
                }}>
                  🎨 UI Preferences
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    color: 'white',
                    cursor: 'pointer'
                  }}>
                    <span>Dark Mode</span>
                    <input type="checkbox" defaultChecked style={{ width: '18px', height: '18px' }} />
                  </label>

                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    color: 'white',
                    cursor: 'pointer'
                  }}>
                    <span>Compact Layout</span>
                    <input type="checkbox" style={{ width: '18px', height: '18px' }} />
                  </label>
                </div>
              </div>
            </div>
          </div>
        );
      default:
        return <AdminNotifications />;
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0f0f23 0%, #1a1a2e 50%, #16213e 100%)',
      display: 'flex',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    }}>
      {/* Sidebar */}
      <div style={{
        width: '300px',
        background: 'rgba(255, 255, 255, 0.08)',
        borderRight: '1px solid rgba(102, 126, 234, 0.2)',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '2px 0 20px rgba(0, 0, 0, 0.1)'
      }}>
        {/* Header */}
        <div style={{
          padding: '24px 20px',
          borderBottom: '1px solid rgba(102, 126, 234, 0.3)',
          background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.15) 0%, rgba(118, 75, 162, 0.1) 100%)',
          position: 'relative'
        }}>
          <h1 style={{
            margin: 0,
            color: 'white',
            fontSize: '22px',
            fontWeight: '800',
            letterSpacing: '-0.5px',
            background: 'linear-gradient(135deg, #ffffff 0%, rgba(186, 230, 253, 0.9) 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            textShadow: '0 2px 10px rgba(102, 126, 234, 0.3)'
          }}>
            🔐 Admin Panel
          </h1>
          <p style={{
            margin: '8px 0 0 0',
            color: 'rgba(255, 255, 255, 0.7)',
            fontSize: '13px',
            fontWeight: '500'
          }}>
            System Administration
          </p>
          <div style={{
            position: 'absolute',
            bottom: '-1px',
            left: '20px',
            right: '20px',
            height: '1px',
            background: 'linear-gradient(90deg, transparent 0%, rgba(102, 126, 234, 0.6) 50%, transparent 100%)'
          }}></div>
        </div>

        {/* Navigation */}
        <nav style={{ flex: 1, padding: '24px 0' }}>
          {sidebarItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              style={{
                width: '100%',
                padding: '16px 24px',
                margin: '4px 0',
                background: activeSection === item.id
                  ? 'linear-gradient(135deg, rgba(102, 126, 234, 0.25) 0%, rgba(118, 75, 162, 0.15) 100%)'
                  : 'transparent',
                border: 'none',
                borderLeft: activeSection === item.id ? '4px solid #667eea' : '4px solid transparent',
                borderRadius: activeSection === item.id ? '0 12px 12px 0' : '0',
                color: activeSection === item.id ? 'white' : 'rgba(255, 255, 255, 0.75)',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '15px',
                fontWeight: activeSection === item.id ? '700' : '500',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                position: 'relative',
                overflow: 'hidden'
              }}
              onMouseEnter={(e) => {
                if (activeSection !== item.id) {
                  e.target.style.background = 'rgba(255, 255, 255, 0.08)';
                  e.target.style.transform = 'translateX(4px)';
                }
              }}
              onMouseLeave={(e) => {
                if (activeSection !== item.id) {
                  e.target.style.background = 'transparent';
                  e.target.style.transform = 'translateX(0)';
                }
              }}
            >
              <span style={{
                fontSize: '18px',
                filter: activeSection === item.id ? 'drop-shadow(0 0 8px rgba(102, 126, 234, 0.5))' : 'none'
              }}>
                {item.icon}
              </span>
              <span style={{
                position: 'relative',
                zIndex: 1
              }}>
                {item.label}
              </span>
              {activeSection === item.id && (
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.05) 100%)',
                  borderRadius: '0 12px 12px 0'
                }}></div>
              )}
            </button>
          ))}
        </nav>

        {/* Logout */}
        <div style={{
          padding: '24px 20px',
          borderTop: '1px solid rgba(102, 126, 234, 0.3)',
          background: 'rgba(255, 255, 255, 0.02)'
        }}>
          <button
            onClick={handleLogout}
            style={{
              width: '100%',
              padding: '14px',
              background: 'linear-gradient(135deg, rgba(245, 101, 101, 0.15) 0%, rgba(220, 38, 38, 0.1) 100%)',
              border: '1px solid rgba(245, 101, 101, 0.4)',
              borderRadius: '10px',
              color: '#fca5a5',
              cursor: 'pointer',
              fontSize: '15px',
              fontWeight: '600',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              position: 'relative',
              overflow: 'hidden'
            }}
            onMouseEnter={(e) => {
              e.target.style.background = 'linear-gradient(135deg, rgba(245, 101, 101, 0.25) 0%, rgba(220, 38, 38, 0.2) 100%)';
              e.target.style.transform = 'translateY(-1px)';
              e.target.style.boxShadow = '0 4px 15px rgba(245, 101, 101, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.target.style.background = 'linear-gradient(135deg, rgba(245, 101, 101, 0.15) 0%, rgba(220, 38, 38, 0.1) 100%)';
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = 'none';
            }}
          >
            🚪 Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {renderContent()}
      </div>
    </div>
  );
};

export default Admin;
