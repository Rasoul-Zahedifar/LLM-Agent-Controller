// frontend/src/components/layout/AdminPanel/Settings.jsx
import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../../constants/constants';
import { getJourneyLessonDisplayTitle } from '../DeltaLearningPath/config/lessonDisplayTitle';
import './style/Settings.css';

const FALLBACK_CATEGORY_OPTIONS = [
  { value: 'what-is-a-control-system', label: 'Control System Basics' },
  { value: 'open-vs-closed-loop', label: 'Open vs Closed Loop' },
  { value: 'feedback-benefits-drawbacks', label: 'Feedback Pros & Cons' },
  { value: 'differential-to-transfer', label: 'Diff Eq to TF' },
  { value: 'block-diagram', label: 'Block Diagram Representation' },
  { value: 'pole-placement', label: 'Pole Placement' },
  { value: 'step-response', label: 'Step Response' },
  { value: 'bode-plot', label: 'Bode Plot' }
];

const Settings = () => {
  // User Registration State
  const [userForm, setUserForm] = useState({
    username: '',
    email: '',
    password: ''
  });
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerMessage, setRegisterMessage] = useState('');


  // Question Bank State
  const [questionForm, setQuestionForm] = useState({
    question: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctAnswer: '0',
    category: FALLBACK_CATEGORY_OPTIONS[0].value,
    score: 10
  });
  const [questionLoading, setQuestionLoading] = useState(false);
  const [questionMessage, setQuestionMessage] = useState('');

  // Question Bank Viewer State
  const [questionBank, setQuestionBank] = useState([]);
  const [loadingBank, setLoadingBank] = useState(true);
  const [expandedCategories, setExpandedCategories] = useState({});
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [editForm, setEditForm] = useState({
    question: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctAnswer: '0',
    category: FALLBACK_CATEGORY_OPTIONS[0].value,
    score: 10
  });
  const [editLoading, setEditLoading] = useState(false);
  const [categoryOptions, setCategoryOptions] = useState(FALLBACK_CATEGORY_OPTIONS);

  const getAdminToken = () => localStorage.getItem('admin_token');

  // Load question bank
  const loadQuestionBank = async () => {
    try {
      setLoadingBank(true);
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/question-bank/list`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setQuestionBank(data.questions || []);
      } else {
        console.error('Failed to load question bank');
        setQuestionBank([]);
      }
    } catch (error) {
      console.error('Error loading question bank:', error);
      setQuestionBank([]);
    } finally {
      setLoadingBank(false);
    }
  };

  const loadJourneyCategories = async () => {
    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/journey-lessons`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      if (!response.ok) {
        throw new Error('Failed to load journey lessons');
      }

      const data = await response.json();
      const parsedCategories = Array.isArray(data)
        ? data
            .map((lesson, index) => ({
              value: String(lesson?.course_slug || lesson?.id || '').trim(),
              rawTitle: String(lesson?.title || lesson?.course_slug || `Lesson ${index + 1}`),
              order: typeof lesson?.order === 'number' ? lesson.order : index + 1
            }))
            .filter((lesson) => lesson.value)
            .sort((a, b) => a.order - b.order)
            .map(({ value, rawTitle }) => ({
              value,
              label: getJourneyLessonDisplayTitle({ id: value, title: rawTitle })
            }))
        : [];

      if (parsedCategories.length > 0) {
        setCategoryOptions(parsedCategories);
        setQuestionForm((prev) =>
          parsedCategories.some((category) => category.value === prev.category)
            ? prev
            : { ...prev, category: parsedCategories[0].value }
        );
      }
    } catch (error) {
      console.error('Error loading journey categories:', error);
    }
  };

  // Handle question editing
  const startEditing = (question) => {
    setEditingQuestion(question);
    setEditForm({
      question: question.question,
      optionA: question.options[0],
      optionB: question.options[1],
      optionC: question.options[2],
      optionD: question.options[3],
      correctAnswer: question.correct_answer.toString(),
      category: question.category,
      score: question.score
    });
  };

  // Handle edit submission
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingQuestion) return;

    setEditLoading(true);

    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/question-bank/update/${editingQuestion.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(editForm)
      });

      if (response.ok) {
        setEditingQuestion(null);
        loadQuestionBank(); // Reload the list
      } else {
        const data = await response.json();
        alert(data.detail || 'Failed to update question');
      }
    } catch (error) {
      console.error('Error updating question:', error);
      alert('Network error occurred');
    } finally {
      setEditLoading(false);
    }
  };

  // Handle question deletion
  const handleDeleteQuestion = async (questionId) => {
    if (!confirm('Are you sure you want to delete this question?')) return;

    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/question-bank/delete/${questionId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        loadQuestionBank(); // Reload the list
      } else {
        const data = await response.json();
        alert(data.detail || 'Failed to delete question');
      }
    } catch (error) {
      console.error('Error deleting question:', error);
      alert('Network error occurred');
    }
  };

  // Group questions by category
  const questionsByCategory = questionBank.reduce((acc, question) => {
    if (!acc[question.category]) {
      acc[question.category] = [];
    }
    acc[question.category].push(question);
    return acc;
  }, {});

  // Toggle category expansion
  const toggleCategory = (category) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  const getCategoryDisplayLabel = (categorySlug) => {
    const matchedCategory = categoryOptions.find(
      (category) => category.value === categorySlug
    );
    if (matchedCategory?.label) {
      return matchedCategory.label;
    }

    return getJourneyLessonDisplayTitle({
      id: categorySlug,
      title: String(categorySlug || '').replace(/-/g, ' ')
    });
  };

  // Handle user registration
  const handleUserRegistration = async (e) => {
    e.preventDefault();
    setRegisterMessage('');

    // Validation
    if (!userForm.username.trim()) {
      setRegisterMessage('Username is required');
      return;
    }

    if (!userForm.password) {
      setRegisterMessage('Password is required');
      return;
    }

    if (!userForm.email.trim()) {
      setRegisterMessage('Email is required');
      return;
    }

    setRegisterLoading(true);

    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/register-user`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: userForm.username.trim(),
          email: userForm.email.trim(),
          password: userForm.password
        })
      });

      const data = await response.json();

      if (response.ok) {
        setRegisterMessage('User registered successfully!');
        setUserForm({ username: '', email: '', password: '' });
      } else {
        setRegisterMessage(data.detail || 'Registration failed');
      }
    } catch (error) {
      console.error('Registration error:', error);
      setRegisterMessage('Network error occurred');
    } finally {
      setRegisterLoading(false);
    }
  };

  // Handle question bank submission
  const handleQuestionSubmission = async (e) => {
    e.preventDefault();
    setQuestionMessage('');

    // Validation
    if (!questionForm.question.trim()) {
      setQuestionMessage('Question text is required');
      return;
    }

    if (!questionForm.optionA.trim() || !questionForm.optionB.trim() ||
        !questionForm.optionC.trim() || !questionForm.optionD.trim()) {
      setQuestionMessage('All four options are required');
      return;
    }

    const score = parseInt(questionForm.score);
    if (isNaN(score) || score < 1 || score > 100) {
      setQuestionMessage('Score must be a number between 1 and 100');
      return;
    }

    setQuestionLoading(true);

    try {
      const token = getAdminToken();
      const response = await fetch(`${API_BASE_URL}/api/admin/question-bank/add`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(questionForm)
      });

      const data = await response.json();

      if (response.ok) {
        setQuestionMessage('Question added to bank successfully!');
        const resetCategory = categoryOptions[0]?.value || FALLBACK_CATEGORY_OPTIONS[0].value;
        setQuestionForm({
          question: '',
          optionA: '',
          optionB: '',
          optionC: '',
          optionD: '',
          correctAnswer: '0',
          category: resetCategory,
          score: 10
        });
      } else {
        setQuestionMessage(data.detail || 'Failed to add question');
      }
    } catch (error) {
      console.error('Question submission error:', error);
      setQuestionMessage('Network error occurred');
    } finally {
      setQuestionLoading(false);
    }
  };

  // Load question bank on component mount
  useEffect(() => {
    loadQuestionBank();
    loadJourneyCategories();
  }, []);

  return (
    <div className="settings-container">
      <div className="settings-header">
        <h2 className="settings-title">
          ⚙️ Admin Settings
        </h2>
        <p className="settings-subtitle">
          User management and lesson administration
        </p>
      </div>

      <div className="settings-content">
        {/* User Registration Section */}
        <div className="settings-section">
          <div className="section-header">
            <h3 className="section-title">👤 User Registration</h3>
            <p className="section-description">
              Register new users with admin privileges
            </p>
          </div>

          <div className="settings-card">
            <form onSubmit={handleUserRegistration} className="registration-form">
              <div className="form-group">
                <label className="form-label">Username *</label>
                <input
                  type="text"
                  className="form-input"
                  value={userForm.username}
                  onChange={(e) => setUserForm({...userForm, username: e.target.value})}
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
                  onChange={(e) => setUserForm({...userForm, password: e.target.value})}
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
                  onChange={(e) => setUserForm({...userForm, email: e.target.value})}
                  placeholder="Enter email"
                  required
                />
              </div>

              {registerMessage && (
                <div className={`message ${registerMessage.includes('successfully') ? 'success' : 'error'}`}>
                  {registerMessage}
                </div>
              )}

              <button
                type="submit"
                className="submit-btn"
                disabled={registerLoading}
              >
                {registerLoading ? 'Registering...' : 'Register User'}
              </button>
            </form>
          </div>
        </div>

        {/* Question Bank Section */}
        <div className="settings-section">
          <div className="section-header">
            <h3 className="section-title">❓ Question Bank</h3>
            <p className="section-description">
              Add questions to the question bank for future use
            </p>
          </div>

        <div className="settings-card">
            <form onSubmit={handleQuestionSubmission} className="question-form">
              <div className="form-group">
                <label className="form-label">Question Text *</label>
                <textarea
                  className="form-textarea"
                  value={questionForm.question}
                  onChange={(e) => setQuestionForm({...questionForm, question: e.target.value})}
                  placeholder="Enter the question text"
                  rows="3"
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Option 1 *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={questionForm.optionA}
                    onChange={(e) => setQuestionForm({...questionForm, optionA: e.target.value})}
                    placeholder="Enter option 1"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Option 2 *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={questionForm.optionB}
                    onChange={(e) => setQuestionForm({...questionForm, optionB: e.target.value})}
                    placeholder="Enter option 2"
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Option 3 *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={questionForm.optionC}
                    onChange={(e) => setQuestionForm({...questionForm, optionC: e.target.value})}
                    placeholder="Enter option 3"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Option 4 *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={questionForm.optionD}
                    onChange={(e) => setQuestionForm({...questionForm, optionD: e.target.value})}
                    placeholder="Enter option 4"
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Correct Answer *</label>
                  <select
                    className="form-select"
                    value={questionForm.correctAnswer}
                    onChange={(e) => setQuestionForm({...questionForm, correctAnswer: e.target.value})}
                    required
                  >
                    <option value="0">Option 1</option>
                    <option value="1">Option 2</option>
                    <option value="2">Option 3</option>
                    <option value="3">Option 4</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Score *</label>
              <input
                type="number"
                    className="form-input"
                    value={questionForm.score}
                    onChange={(e) => setQuestionForm({...questionForm, score: e.target.value})}
                    placeholder="e.g., 10"
                    min="1"
                    max="100"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Category</label>
                <select
                  className="form-select"
                  value={questionForm.category}
                  onChange={(e) => setQuestionForm({...questionForm, category: e.target.value})}
                >
                  {categoryOptions.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>

              {questionMessage && (
                <div className={`message ${questionMessage.includes('successfully') ? 'success' : 'error'}`}>
                  {questionMessage}
                </div>
              )}

              <button
                type="submit"
                className="submit-btn primary"
                disabled={questionLoading}
              >
                {questionLoading ? 'Adding Question...' : 'Add to Question Bank'}
              </button>
            </form>
          </div>
        </div>

        {/* Question Bank Viewer Section */}
        <div className="settings-section">
          <div className="section-header">
            <h3 className="section-title">📋 Question Bank Viewer</h3>
            <p className="section-description">
              View, edit, and manage questions in the question bank
            </p>
        </div>

        <div className="settings-card">
            <div className="question-bank-viewer">
              {loadingBank ? (
                <div className="loading">Loading question bank...</div>
              ) : questionBank.length === 0 ? (
                <div className="no-questions">No questions found in the bank.</div>
              ) : (
                Object.entries(questionsByCategory).map(([category, questions]) => (
                    <div key={category} className="category-section">
                      <div
                        className="category-header"
                        onClick={() => toggleCategory(category)}
                      >
                        <div className="category-info">
                          <h4 className="category-name">{getCategoryDisplayLabel(category)}</h4>
                          <span className="question-count">{questions.length} questions</span>
                        </div>
                        <span className={`expand-icon ${expandedCategories[category] ? 'expanded' : ''}`}></span>
                      </div>

                      {expandedCategories[category] && (
                        <div className="category-content">
                          <div className="question-list">
                            {questions.map((question, index) => (
                              <div key={question.id} className="question-card">
                                <div className="question-header">
                                  <h5 className="question-number">Question {index + 1}</h5>
                                  <div className="question-score">Score: {question.score}</div>
                                </div>
                                <div className="question-content">
                                  <div className="question-text">{question.question}</div>
                                  <div className="options-grid">
                                    {question.options.map((option, index) => (
                                      <div
                                        key={index}
                                        className={`option-item ${index === question.correct_answer ? 'correct' : ''}`}
                                      >
                                        <span className="option-label">{index + 1}.</span>
                                        <span className="option-text">{option}</span>
                                        {index === question.correct_answer && (
                                          <span className="correct-indicator">✓</span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                                <div className="question-footer">
                                  <div className="question-actions">
                                    <button
                                      className="action-btn edit-btn"
                                      onClick={() => startEditing(question)}
                                      title="Edit Question"
                                    >
                                      ✏️
                                    </button>
                                    <button
                                      className="action-btn delete-btn"
                                      onClick={() => handleDeleteQuestion(question.id)}
                                      title="Delete Question"
                                    >
                                      🗑️
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Question Modal */}
      {editingQuestion && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Edit Question</h3>
              <button
                className="close-btn"
                onClick={() => setEditingQuestion(null)}
              >
                ×
              </button>
            </div>
            <form className="modal-form" onSubmit={handleEditSubmit}>
              <div className="form-row">
                <label>Question:</label>
                <textarea
                  value={editForm.question}
                  onChange={(e) => setEditForm({...editForm, question: e.target.value})}
                  required
                  rows={3}
                />
              </div>

              <div className="form-row">
                <label>Option 1:</label>
                <input
                  type="text"
                  value={editForm.optionA}
                  onChange={(e) => setEditForm({...editForm, optionA: e.target.value})}
                  required
                />
              </div>

              <div className="form-row">
                <label>Option 2:</label>
                <input
                  type="text"
                  value={editForm.optionB}
                  onChange={(e) => setEditForm({...editForm, optionB: e.target.value})}
                  required
                />
              </div>

              <div className="form-row">
                <label>Option 3:</label>
                <input
                  type="text"
                  value={editForm.optionC}
                  onChange={(e) => setEditForm({...editForm, optionC: e.target.value})}
                  required
                />
              </div>

              <div className="form-row">
                <label>Option 4:</label>
                <input
                  type="text"
                  value={editForm.optionD}
                  onChange={(e) => setEditForm({...editForm, optionD: e.target.value})}
                  required
                />
              </div>

              <div className="form-row">
                <label>Correct Answer:</label>
                <select
                  value={editForm.correctAnswer}
                  onChange={(e) => setEditForm({...editForm, correctAnswer: e.target.value})}
                  required
                >
                  <option value="0">1</option>
                  <option value="1">2</option>
                  <option value="2">3</option>
                  <option value="3">4</option>
                </select>
              </div>

              <div className="form-row">
                <label>Category:</label>
                <select
                  value={editForm.category}
                  onChange={(e) => setEditForm({...editForm, category: e.target.value})}
                  required
                >
                  {!categoryOptions.some((category) => category.value === editForm.category) && (
                    <option value={editForm.category}>
                      {getCategoryDisplayLabel(editForm.category)}
                    </option>
                  )}
                  {categoryOptions.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <label>Score:</label>
                <input
                  type="number"
                  value={editForm.score}
                  onChange={(e) => setEditForm({...editForm, score: e.target.value})}
                  min="1"
                  max="100"
                  required
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="cancel-btn" onClick={() => setEditingQuestion(null)}>
                  Cancel
                </button>
                <button type="submit" disabled={editLoading}>
                  {editLoading ? 'Updating...' : 'Update Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
