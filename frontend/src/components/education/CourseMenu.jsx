// frontend/src/components/education/CourseMenu.jsx

import { useParams, Link } from 'react-router-dom';
import { FiArrowRight } from "react-icons/fi";
import "./style/CourseMenu.css";

const CourseMenu = () => {
  const { slug } = useParams();

  // Define menu items with icons (assuming you have icons in assets/static)
  const menuItems = [
    {
      title: 'Question Bank',
      description: 'Access a comprehensive bank of questions for practice and assessment.',
      icon: '/assets/static/question-bank-icon.png',
      path: `/education/course/${slug}/question-bank`,
    },
    {
      title: 'Notes',
      description: 'Detailed lecture notes and materials for in-depth study.',
      icon: '/assets/static/notes-icon.png',
      path: `/education/course/${slug}/notes`,
    },
    {
      title: 'Quiz',
      description: 'Interactive quizzes to test your knowledge and understanding.',
      icon: '/assets/static/quiz-icon.png',
      path: `/education/course/${slug}/quiz`,
    },
    {
      title: 'Educational Video',
      description: 'Watch instructional videos to enhance your learning experience.',
      icon: '/assets/static/video-icon.png',
      path: `/education/course/${slug}/video`,
    },
  ];

  return (
    <div className="course-menu-wrapper">
      <header className="course-menu-header">
        <Link to="/education" className="course-menu-back-link">
          ← Back to Courses
        </Link>
        <h1>{slug.replace(/-/g, " ").toUpperCase()} Menu</h1>
        <p>
          Select a section to explore the course content or take the full
          comprehensive course below.
        </p>
      </header>

      <div className="course-menu-main-link-wrapper">
        <Link
          to={`/education/course/${slug}/comprehensive`}
          className="course-menu-main-link"
        >
          Start Comprehensive Course
          <FiArrowRight className="course-menu-main-link-icon" />
        </Link>
      </div>

      <section className="course-menu-grid">
        {menuItems.map((item, index) => (
          <Link key={index} to={item.path} className="course-menu-card">
            <img
              src={item.icon}
              alt={`${item.title} Icon`}
              className="course-menu-icon"
            />
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </Link>
        ))}
      </section>
    </div>
  );
};

export default CourseMenu;