// Upfrontend/src/App.jsx 

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './components/layout/Home';
import FlashCardTopics from './components/flashcards/FlashCardTopics';
import FlashCardCarousel from './components/flashcards/FlashCardCarousel';
import EducationCourses from './components/education/EducationCourses';
import CourseMenu from './components/education/CourseMenu'; 
import QuestionBank from './components/education/QuestionBank';
import Notes from './components/education/Notes'; 
import Quiz from './components/education/Quiz';
import Video from './components/education/Video'; 
import Controller from './components/common/Controller';
import FloatingChatBot from './components/layout/FloatingChatBot';
import Feedback from './components/layout/Feedback';
import Comprehensive from './components/education/Comprehensive';
import { PageDataContext } from './PageDataContext';
import { useState } from 'react';

function App() {
  const [pageData, setPageData] = useState({});

  return (
    <Router>
      <PageDataContext.Provider value={{pageData, setPageData}}>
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
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/education/course/:slug/comprehensive" element={<Comprehensive />} />
        </Routes>
      </PageDataContext.Provider>
    </Router>
  );
}

export default App;