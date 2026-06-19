// frontend/src/App.jsx

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Home from './components/layout/Home/Home';
import FlashCardTopics from './components/flashcards/FlashCardTopics';
import FlashCardCarousel from './components/flashcards/FlashCardCarousel';
import EducationCourses from './components/education/EducationCourses';
import CourseMenu from './components/education/CourseMenu';
import QuestionBank from './components/education/QuestionBank';
import Notes from './components/education/Notes';
import Quiz from './components/education/Quiz';
import Video from './components/education/Video';
import Controller from './components/controller/Controller';
import FloatingChatBot from "./components/layout/FloatingChatBot/FloatingChatBot";
import Feedback from "./components/layout/Feedback/Feedback";
import Comprehensive from './components/education/Comprehensive';
import Login from './components/layout/Login/Login';
import Admin from './components/layout/AdminPanel/AdminHome';
import Forums from './components/layout/AdminPanel/Forums';
import MaintenanceMode from './components/layout/Maintenance/MaintenanceMode';
import { PageDataContextProvider } from './PageDataContext';
import RouteTracker from './components/common/RouteTracker';
import DocumentTitle from './components/common/DocumentTitle';
import DeltaLearningShell from "./components/layout/DeltaLearningPath/DeltaLearningShell";
import ForumDiscussion from './components/layout/Notifications/ForumDiscussion';
import ContentCreation from './components/layout/ContentCreation/ContentCreation';
import TeacherCourses from './components/layout/TeacherStudent/TeacherCourses';
import TeacherStudentCommunication from './components/layout/TeacherStudent/TeacherStudentCommunication';
import UserProfile from './components/layout/Profile/UserProfile';
import { STORAGE_KEYS, ROUTES, API_BASE_URL } from './constants/constants';
import AppLoadingScreen from './components/common/AppLoadingScreen';

// Simple ProtectedRoute component to check for auth token
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  return token ? children : <Navigate to={ROUTES.LOGIN} replace />;
};

const hasTeacherCourseAccessFromProfile = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed?.is_teacher === true;
  } catch {
    return false;
  }
};

const TeacherProtectedRoute = ({ children }) => {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  if (!token) return <Navigate to={ROUTES.LOGIN} replace />;
  return hasTeacherCourseAccessFromProfile() ? children : <Navigate to={ROUTES.HOME} replace />;
};

// AdminProtectedRoute component to check for admin token
const AdminProtectedRoute = ({ children }) => {
  const adminToken = localStorage.getItem('admin_token');
  return adminToken ? children : <Navigate to="/admin" replace />;
};

// Component to check system status and show maintenance mode if needed
const SystemStatusChecker = ({ children }) => {
  const [systemActive, setSystemActive] = React.useState(true);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const checkSystemStatus = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/system/status/public`, {
          signal: controller.signal,
        });
        if (response.ok) {
          const status = await response.json();
          setSystemActive(status.system_active);
        } else {
          setSystemActive(true);
        }
      } catch {
        setSystemActive(true);
      } finally {
        clearTimeout(timeoutId);
        setLoading(false);
      }
    };

    checkSystemStatus();
    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  if (loading) {
    return <AppLoadingScreen />;
  }

  return systemActive ? children : <MaintenanceMode />;
};

const AppContent = () => {
  const location = useLocation();
  const isLoginPage = location.pathname === ROUTES.LOGIN;
  const isContentCreationPage = location.pathname === '/content-creation';
  const isHomePage = location.pathname === ROUTES.HOME;

  return (
    <PageDataContextProvider>
      {!isLoginPage && !isContentCreationPage && !isHomePage && <FloatingChatBot />}
      <DocumentTitle />
      <RouteTracker />
      <SystemStatusChecker>
        <Routes>
          <Route path={ROUTES.LOGIN} element={<Login />} />
          <Route path={ROUTES.HOME} element={<ProtectedRoute><Home /></ProtectedRoute>} />
          <Route path={ROUTES.PROFILE} element={<ProtectedRoute><UserProfile /></ProtectedRoute>} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/learning" element={<ProtectedRoute><DeltaLearningShell /></ProtectedRoute>} />
          <Route path={`${ROUTES.CONTROLLER}/:activeSessionID?`} element={<ProtectedRoute><Controller /></ProtectedRoute>} />
          <Route path="/flashcard" element={<ProtectedRoute><FlashCardTopics /></ProtectedRoute>} />
          <Route path="/flashcard/:topicSlug" element={<ProtectedRoute><FlashCardCarousel /></ProtectedRoute>} />
          <Route path="/education" element={<ProtectedRoute><EducationCourses /></ProtectedRoute>} />
          <Route path="/education/course/:slug" element={<ProtectedRoute><CourseMenu /></ProtectedRoute>} />
          <Route path="/education/course/:slug/question-bank" element={<ProtectedRoute><QuestionBank /></ProtectedRoute>} />
          <Route path="/education/course/:slug/notes" element={<ProtectedRoute><Notes /></ProtectedRoute>} />
          <Route path="/education/course/:slug/quiz" element={<ProtectedRoute><Quiz /></ProtectedRoute>} />
          <Route path="/education/course/:slug/video" element={<ProtectedRoute><Video /></ProtectedRoute>} />
          <Route path="/feedback" element={<ProtectedRoute><Feedback /></ProtectedRoute>} />
          <Route path="/education/course/:slug/comprehensive" element={<ProtectedRoute><Comprehensive /></ProtectedRoute>} />
          <Route path="/forum/:forumId" element={<ProtectedRoute><ForumDiscussion /></ProtectedRoute>} />
          <Route path="/forum" element={<ProtectedRoute><ForumDiscussion /></ProtectedRoute>} />
          {/* Admin routes for forum access */}
          <Route path="/admin/forum/:forumId" element={<AdminProtectedRoute><ForumDiscussion isAdminMode={true} /></AdminProtectedRoute>} />
          <Route path="/admin/forum" element={<AdminProtectedRoute><ForumDiscussion isAdminMode={true} /></AdminProtectedRoute>} />
          <Route path="/admin/forums" element={<AdminProtectedRoute><ForumDiscussion isAdminMode={true} /></AdminProtectedRoute>} />
          <Route path="/admin/courses/:teacherUsername" element={<AdminProtectedRoute><TeacherCourses isAdminMode={true} /></AdminProtectedRoute>} />
          <Route path="/content-creation" element={<ProtectedRoute><ContentCreation /></ProtectedRoute>} />
          <Route path="/courses" element={<ProtectedRoute><TeacherStudentCommunication /></ProtectedRoute>} />
          <Route path="/teacher-courses" element={<TeacherProtectedRoute><TeacherCourses /></TeacherProtectedRoute>} />
          {/* <Route path="*" element={<Navigate to={ROUTES.LOGIN} replace />} /> */}
        </Routes>
      </SystemStatusChecker>
    </PageDataContextProvider>
  );
};

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
