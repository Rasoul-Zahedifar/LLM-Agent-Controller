// Upfrontend/src/App.jsx 

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './components/Home';
import FlashCardTopics from './components/FlashCardTopics';
import FlashCardCarousel from './components/FlashCardCarousel';
import EducationCourses from './components/EducationCourses';
import CourseMenu from './components/CourseMenu'; 
import QuestionBank from './components/QuestionBank';
import Notes from './components/Notes'; 
import Quiz from './components/Quiz';
import Video from './components/Video'; 
import Controller from './components/Controller';
import FloatingChatBot from './components/FloatingChatBot'; 

function App() {
  return (
    <Router>
      <FloatingChatBot /> {/* Add it here to make it floating on all pages */}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/controller" element={<Controller />} />
        <Route path="/flashcard" element={<FlashCardTopics />} />
        <Route path="/flashcard/system-characteristics" element={<FlashCardCarousel />} />
        <Route path="/education" element={<EducationCourses />} />
        <Route path="/education/course/:slug" element={<CourseMenu />} />
        <Route path="/education/course/:slug/question-bank" element={<QuestionBank />} />
        <Route path="/education/course/:slug/notes" element={<Notes />} />
        <Route path="/education/course/:slug/quiz" element={<Quiz />} />
        <Route path="/education/course/:slug/video" element={<Video />} />
      </Routes>
    </Router>
  );
}

export default App;