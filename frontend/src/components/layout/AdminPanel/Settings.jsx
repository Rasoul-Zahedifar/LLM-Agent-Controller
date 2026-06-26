// frontend/src/components/layout/AdminPanel/Settings.jsx
import React, { useState } from "react";
import { API_BASE_URL } from "../../../constants/api.constants";
import "./style/Settings.css";

const Settings = () => {
  const [userForm, setUserForm] = useState({
    username: "",
    email: "",
    password: "",
  });
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerMessage, setRegisterMessage] = useState("");

  const getAdminToken = () => localStorage.getItem("admin_token");

  const handleUserRegistration = async (e) => {
    e.preventDefault();
    setRegisterMessage("");

    if (!userForm.username.trim()) {
      setRegisterMessage("Username is required");
      return;
    }
    if (!userForm.password) {
      setRegisterMessage("Password is required");
      return;
    }
    if (!userForm.email.trim()) {
      setRegisterMessage("Email is required");
      return;
    }

    setRegisterLoading(true);
    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/register-user`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: userForm.username.trim(),
          email: userForm.email.trim(),
          password: userForm.password,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setRegisterMessage("User registered successfully!");
        setUserForm({ username: "", email: "", password: "" });
      } else {
        setRegisterMessage(data.detail || "Registration failed");
      }
    } catch (error) {
      console.error("Registration error:", error);
      setRegisterMessage("Network error occurred");
    } finally {
      setRegisterLoading(false);
    }
  };

  return (
    <div className="settings-container">
      <div className="settings-header">
        <h2 className="settings-title">⚙️ Admin Settings</h2>
      </div>

      <div className="settings-content">
        <div className="settings-section">
          <div className="section-header">
            <h3 className="section-title">👤 User Registration</h3>
            <p className="section-description">Register new users</p>
          </div>

          <div className="settings-card">
            <form onSubmit={handleUserRegistration} className="registration-form">
              <div className="form-group">
                <label className="form-label">Username *</label>
                <input
                  type="text"
                  className="form-input"
                  value={userForm.username}
                  onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                  placeholder="Enter username"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password *</label>
                <input
                  type="password"
                  className="form-input"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  placeholder="Enter password"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email *</label>
                <input
                  type="email"
                  className="form-input"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  placeholder="Enter email"
                  required
                />
              </div>
              {registerMessage ? (
                <div className={`message ${registerMessage.includes("successfully") ? "success" : "error"}`}>
                  {registerMessage}
                </div>
              ) : null}
              <button type="submit" className="submit-btn" disabled={registerLoading}>
                {registerLoading ? "Registering..." : "Register User"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
