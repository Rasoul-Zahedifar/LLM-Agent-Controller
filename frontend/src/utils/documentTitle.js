// frontend/src/utils/documentTitle.js
import { TITLES } from '../constants/notes.constants';

export const APP_NAME = 'N1EDTech';

const humanizeSlug = (slug = '') =>
  String(slug)
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const courseTitle = (slug) => TITLES[slug] || humanizeSlug(slug);

const formatTitle = (pageTitle) => (pageTitle ? `${APP_NAME} | ${pageTitle}` : APP_NAME);

export const getLearningPathTitle = (lessonId) => {
  if (!lessonId) return formatTitle('Learning Path');
  return formatTitle(`${courseTitle(lessonId)} – Learning`);
};

export const getPageTitle = (pathname = '/') => {
  const path = pathname || '/';

  if (path === '/login') return formatTitle('Login');
  if (path === '/') return formatTitle('Home');
  if (path === '/learning') return formatTitle('Learning Path');
  if (path.startsWith('/controller')) return formatTitle('Controller');
  if (path === '/flashcard') return formatTitle('Flashcards');

  const flashcardMatch = path.match(/^\/flashcard\/([^/]+)$/);
  if (flashcardMatch) return formatTitle(humanizeSlug(flashcardMatch[1]));

  if (path === '/education') return formatTitle('Education');

  const educationMatch = path.match(/^\/education\/course\/([^/]+)(?:\/(question-bank|notes|quiz|video|comprehensive))?$/);
  if (educationMatch) {
    const [, slug, section] = educationMatch;
    const course = courseTitle(slug);
    if (!section) return formatTitle(course);
    const sectionTitles = {
      'question-bank': 'Question Bank',
      notes: 'Notes',
      quiz: 'Quiz',
      video: 'Video',
      comprehensive: 'Comprehensive',
    };
    return formatTitle(`${sectionTitles[section]} – ${course}`);
  }

  if (path === '/feedback') return formatTitle('Feedback');
  if (path === '/forum') return formatTitle('Forum');
  if (path.match(/^\/forum\/[^/]+$/)) return formatTitle('Forum Discussion');
  if (path === '/content-creation') return formatTitle('Content Creation');
  if (path === '/courses') return formatTitle('Courses');
  if (path === '/teacher-courses') return formatTitle('Teacher Courses');

  if (path === '/admin') return formatTitle('Admin');
  if (path === '/admin/forums') return formatTitle('Admin Forums');
  if (path === '/admin/forum') return formatTitle('Admin Forum');
  if (path.match(/^\/admin\/forum\/[^/]+$/)) return formatTitle('Admin Forum Discussion');

  const adminCoursesMatch = path.match(/^\/admin\/courses\/([^/]+)$/);
  if (adminCoursesMatch) {
    const teacher = decodeURIComponent(adminCoursesMatch[1]);
    return formatTitle(`Courses – ${teacher}`);
  }

  return APP_NAME;
};
