// frontend/src/components/education/EducationCourses.jsx

import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import "./style/EducationCourses.css";

const EducationCourses = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/content/courses.json')
      .then(response => response.json())
      .then(data => {
        setCourses(data);
        setLoading(false);
      })
      .catch(error => {
        console.error('Error loading courses:', error);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return <div className="page-wrapper">Loading courses...</div>;
  }

 return (
    <div className="page-wrapper" aria-label="Course Catalog">
      <div className="back-button">
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '10px 20px',
            background: 'linear-gradient(145deg, #2a9d8f, #2cbd8d)',
            color: 'white',
            textDecoration: 'none',
            borderRadius: '25px',
            fontWeight: 600,
            transition: 'transform 0.2s, box-shadow 0.2s',
            boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
          }}
          onMouseOver={(e) => {
            e.target.style.transform = 'translateY(-2px)';
            e.target.style.boxShadow = '0 6px 20px rgba(0,0,0,0.3)';
          }}
          onMouseOut={(e) => {
            e.target.style.transform = 'translateY(0)';
            e.target.style.boxShadow = '0 4px 15px rgba(0,0,0,0.2)';
          }}
        >
          ← Back to Home
        </Link>
      </div>
      <header className="education-course-header">
        <h1>Our Control Systems Courses</h1>
        <p>Explore concise modules with hands-on intuition and clear examples.</p>
      </header>
      <section className="education-courses">
        {courses.map((course, index) => (
          <article
            key={index}
            className={`course-card ${course.active ? '' : 'disabled'}`}
          >
            <h3>{course.title}</h3>
            <p>{course.description}</p>
            <Link
              className="learn-more-btn"
              to={course.active ? `/education/course/${course.slug}` : '#'}
              aria-label={`Learn more about ${course.title}`}
            >
              Learn more
            </Link>
          </article>
        ))}
      </section>
    </div>
  );
};

export default EducationCourses;