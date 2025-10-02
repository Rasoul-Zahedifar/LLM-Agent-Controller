// frontend/src/componments/EducationCourses.jsx

import { Link } from 'react-router-dom';

const EducationCourses = () => {
  const courses = [
    {
      title: "Ackermann's Formulas",
      description: "Design full-state feedback controllers using Ackermann’s approach for controllable linear systems.",
      slug: "acker meth",
      active: true,
    },
    {
      title: "Step Response",
      description: "Analyze time-domain behavior, overshoot, settling time, and steady-state error under step input.",
      slug: "step response",
      active: true,
    },
    {
      title: "Pole Placement",
      description: "Place closed-loop poles to meet performance specs and ensure stability via state-space methods.",
      slug: "pole-placement",
      active: false,
    },
    {
      title: "Impulse Response",
      description: "Examine the output to a brief impulse to reveal intrinsic dynamics and stability characteristics.",
      slug: "impulse-response",
      active: false,
    },
    {
      title: "Gain & Phase Margins",
      description: "Quantify robustness to modeling errors using crossover frequencies and stability margins.",
      slug: "gain-phase-margins",
      active: false,
    },
    {
      title: "System Poles & Natural Modes",
      description: "Identify eigenvalues that determine stability and transient speed in time-domain behavior.",
      slug: "system-poles-modes",
      active: false,
    },
    {
      title: "Damping Ratios & Natural Frequencies",
      description: "Extract modal damping and frequencies to link pole locations with overshoot and settling time.",
      slug: "damping-ratios-frequencies",
      active: false,
    },
    {
      title: "System Zeros & Transmission Zeros",
      description: "Understand zeros’ role in shaping response, cancellations, and non-minimum phase effects.",
      slug: "system-zeros",
      active: false,
    },
    {
      title: "Pole-Zero Map Interpretation",
      description: "Plot poles/zeros on the complex plane to connect locations with time- and frequency-domain traits.",
      slug: "pole-zero-map",
      active: false,
    },
    {
      title: "Bode Plots & Frequency Response",
      description: "Use magnitude/phase vs. frequency to understand bandwidth, resonance, and robustness.",
      slug: "bode-plots",
      active: false,
    },
    {
      title: "Nyquist Plot & Stability Criterion",
      description: "Assess closed-loop stability via the encirclement of −1 and visualize loop dynamics.",
      slug: "nyquist",
      active: false,
    },
    {
      title: "Root Locus Design",
      description: "Track pole movement as gain varies to select gains that meet time-domain specs.",
      slug: "root-locus",
      active: false,
    },
  ];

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
      <header className="course-header">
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