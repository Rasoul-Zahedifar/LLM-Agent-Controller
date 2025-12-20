// frontend/src/App.jsx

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
import { PageDataContextProvider } from './PageDataContext';
import RouteTracker from './components/common/RouteTracker';
import DeltaLearningShell from "./components/layout/DeltaLearningPath/DeltaLearningShell";
import { STORAGE_KEYS, ROUTES } from './constants/constants';

// Simple ProtectedRoute component to check for auth token
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  return token ? children : <Navigate to={ROUTES.LOGIN} replace />;
};

const AppContent = () => {
  const location = useLocation();
  const isLoginPage = location.pathname === ROUTES.LOGIN;
  
  return (
    <PageDataContextProvider>
      {!isLoginPage && <FloatingChatBot />}
      <RouteTracker />
      <Routes>
        <Route path={ROUTES.LOGIN} element={<Login />} />
        <Route path={ROUTES.HOME} element={<ProtectedRoute><Home /></ProtectedRoute>} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/learning" element={<ProtectedRoute><DeltaLearningShell /></ProtectedRoute>} />
        <Route path={`${ROUTES.CONTROLLER}/:activeSessionID?`} element={<ProtectedRoute><Controller /></ProtectedRoute>} />
        <Route path="/flashcard" element={<ProtectedRoute><FlashCardTopics /></ProtectedRoute>} />
        <Route path="/flashcard/system-characteristics" element={<ProtectedRoute><FlashCardCarousel /></ProtectedRoute>} />
        <Route path="/education" element={<ProtectedRoute><EducationCourses /></ProtectedRoute>} />
        <Route path="/education/course/:slug" element={<ProtectedRoute><CourseMenu /></ProtectedRoute>} />
        <Route path="/education/course/:slug/question-bank" element={<ProtectedRoute><QuestionBank /></ProtectedRoute>} />
        <Route path="/education/course/:slug/notes" element={<ProtectedRoute><Notes /></ProtectedRoute>} />
        <Route path="/education/course/:slug/quiz" element={<ProtectedRoute><Quiz /></ProtectedRoute>} />
        <Route path="/education/course/:slug/video" element={<ProtectedRoute><Video /></ProtectedRoute>} />
        <Route path="/feedback" element={<ProtectedRoute><Feedback /></ProtectedRoute>} />
        <Route path="/education/course/:slug/comprehensive" element={<ProtectedRoute><Comprehensive /></ProtectedRoute>} />
        {/* <Route path="*" element={<Navigate to={ROUTES.LOGIN} replace />} /> */}
      </Routes>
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