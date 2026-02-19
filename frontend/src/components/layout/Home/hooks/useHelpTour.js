// frontend/src/components/layout/Home/hooks/useHelpTour.js

import { useState } from "react";

const useHelpTour = (showTeacherCourses = false) => {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);

  const baseSteps = [
    {
      title: "Your Rank & Score",
      description: "Displays your current performance level, ranking status, and cumulative score, providing a concise overview of your progress within the platform.",
      position: "right",
      getElement: () => document.querySelector(".user-rank-display"),
    },
    {
      title: "Leaderboard",
      description: "Presents a ranked comparison of users based on performance metrics, allowing you to benchmark your position against others.",
      position: "right",
      getElement: () => document.querySelector(".leaderboard-table"),
    },
    {
      title: "Notifications & Reminders",
      description: "Provides access to system notifications, reminders, and discussion activities. Users can participate in forums, ask questions, respond to others, and engage in structured academic interactions.",
      position: "left",
      getElement: () => document.querySelector(".notification-toggle"),
    },
    {
      title: "Daily Question Shortcut",
      description: "Offers quick access to the daily assessment question, supporting continuous evaluation and consistent learning engagement.",
      position: "left",
      getElement: () => document.querySelector(".daily-question-toggle"),
    },
    {
      title: "Content Creation",
      description: "Enables the creation, management, and publication of educational content, assessments, and structured learning materials.",
      position: "left",
      getElement: () => document.querySelector(".content-creation-toggle"),
    },
    {
      title: "Teacher–Student Space",
      description: "Provides a structured communication space for instructors and learners, supporting announcements, discussions, feedback exchange, and guided academic interactions.",
      position: "left",
      getElement: () => document.querySelector(".teacher-student-toggle"),
    },
    {
      title: "Flash Card",
      description: "In this section, you enter a menu where you can choose between different topics. By selecting a topic, you will be taken to a page containing flashcards that explain that subject. This way, you can review your desired topic effectively and strengthen your skills.",
      position: "right",
      getElement: () => document.querySelector(".card.flash"),
    },
    {
      title: "LLM-Agent-Controller",
      description: "In this section, you have a great teacher who can help you solve problems. You can either work through questions step by step together or simply ask your own questions and get the final solution directly.",
      position: "left",
      getElement: () => document.querySelector(".card.controller"),
    },
    {
      title: "Education",
      description: "By selecting this menu, you will access educational content in five different modes: following a guided learning procedure, browsing the question bank, taking quizzes, watching educational videos, or reading notes and written materials only.",
      position: "right",
      getElement: () => document.querySelector(".card.education"),
    },
    {
      title: "Guided Journey",
      description: "Click this floating button to continue your guided learning path.",
      position: "left",
      getElement: () => document.querySelector(".journey-floating-key"),
    },
    {
      title: "Floating Chat Bot",
      description: "This floating icon represents the chat bot. You can drag it around the screen. Click on it to open the chat window where you can ask questions related to get assistance with the application.",
      position: "right",
      getElement: () => document.querySelector(".chatbot-floating-icon"),
    },
    {
      title: "Feedback",
      description: "Click to submit your feedback about the app.",
      position: "right",
      getElement: () => document.querySelector(".bottom-icon-feedback"),
    },
    {
      title: "Course Search",
      description: "Search for courses by typing what you want to learn.",
      position: "right",
      getElement: () => document.querySelector(".bottom-icon-search"),
    },
  ];

  const teacherCoursesStep = {
    title: "Teacher Courses",
    description: "This card opens the dedicated teacher course workspace where instructors can create, manage, and organize their own courses and class components.",
    position: "left",
    getElement: () => document.querySelector(".card.teacher-courses"),
  };

  const steps = showTeacherCourses
    ? [...baseSteps.slice(0, 9), teacherCoursesStep, ...baseSteps.slice(9)]
    : baseSteps;

  return {
    active,
    step,
    steps,
    start: () => { setActive(true); setStep(0); },
    next: () => {
      if (step < steps.length - 1) setStep(step + 1);
      else { setActive(false); setStep(0); }
    },
    prev: () => step > 0 && setStep(step - 1),
    skip: () => { setActive(false); setStep(0); }
  };
};

export default useHelpTour;
