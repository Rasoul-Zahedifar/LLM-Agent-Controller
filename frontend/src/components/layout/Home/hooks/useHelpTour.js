// frontend/src/components/layout/Home/hooks/useHelpTour.js
import { useMemo, useState } from "react";

const wait = (ms) =>
  new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }
    window.setTimeout(resolve, ms);
  });

const useHelpTour = (config = false) => {
  const options = useMemo(() => {
    if (typeof config === "boolean") {
      return { showTeacherCourses: config };
    }
    return config || {};
  }, [config]);

  const showTeacherCourses = options.showTeacherCourses === true;
  const isCompactMobile = options.isCompactMobile === true;
  const openLeftSidebar = options.openLeftSidebar;
  const openRightSidebar = options.openRightSidebar;
  const closeCompactSidebars = options.closeCompactSidebars;
  const onTourStart = options.onTourStart;
  const onTourEnd = options.onTourEnd;

  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);

  const prepareLeftSidebar = async () => {
    if (!isCompactMobile) return;
    if (typeof openLeftSidebar === "function") {
      openLeftSidebar();
      await wait(320);
    }
  };

  const prepareRightSidebar = async () => {
    if (!isCompactMobile) return;
    if (typeof openRightSidebar === "function") {
      openRightSidebar();
      await wait(320);
    }
  };

  const prepareCenterStage = async () => {
    if (!isCompactMobile) return;
    if (typeof closeCompactSidebars === "function") {
      closeCompactSidebars();
      await wait(260);
    }
  };

  const ensureCardInCenter = async (cardClass) => {
    if (typeof document === "undefined") return;

    const selector = `.home-stage-card.${cardClass}`;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const centered = document.querySelector(`${selector}.card-pos-center`);
      if (centered) return;

      const target = document.querySelector(selector);
      if (!target) return;

      const moveLeft = target.classList.contains("card-pos-left");
      const moveRight = target.classList.contains("card-pos-right");
      const navSelector = moveLeft
        ? ".home-stage-nav-left"
        : moveRight
          ? ".home-stage-nav-right"
          : null;
      const navButton = navSelector ? document.querySelector(navSelector) : null;
      if (!navButton || navButton.disabled) return;

      navButton.click();
      await wait(420);
    }
  };

  const leftSidebarSteps = [
    {
      title: "Rank Overview",
      description:
        "Your profile, league, score, and progress to the next rank are shown here.",
      position: "right",
      getElement: () => document.querySelector(".user-rank-display"),
      beforeShow: prepareLeftSidebar,
    },
    {
      title: "Leaderboard",
      description:
        "Compare your performance with top players and track your live standing.",
      position: "right",
      getElement: () => document.querySelector(".leaderboard-table"),
      beforeShow: prepareLeftSidebar,
    },
  ];

  const rightSidebarHeaderSteps = [
    {
      title: "Logout",
      description: "Sign out of your account securely from here.",
      position: "left",
      getElement: () => document.querySelector(".bottom-icon-logout"),
      beforeShow: prepareRightSidebar,
    },
    {
      title: "Course Search",
      description: "Find courses quickly by typing your learning goal.",
      position: "left",
      getElement: () => document.querySelector(".bottom-icon-search"),
      beforeShow: prepareRightSidebar,
    },
    {
      title: "Feedback",
      description: "Send product feedback to help improve the platform.",
      position: "left",
      getElement: () => document.querySelector(".bottom-icon-feedback"),
      beforeShow: prepareRightSidebar,
    },
    {
      title: "Help Tour",
      description: "Use this button anytime to restart the full guided tour.",
      position: "left",
      getElement: () => document.querySelector(".bottom-icon-help"),
      beforeShow: prepareRightSidebar,
    },
    {
      title: "Notifications",
      description:
        "Open reminders, updates, and forum activity from the notification center.",
      position: "left",
      getElement: () => document.querySelector(".notification-toggle"),
      beforeShow: prepareRightSidebar,
    },
  ];

  const quickActionSteps = [
    {
      title: "Daily Question",
      description:
        "Answer the daily challenge to earn points and keep your streak alive.",
      position: "left",
      getElement: () => document.querySelector(".home-side-action.daily-question-action"),
      beforeShow: prepareRightSidebar,
    },
    {
      title: "Content Creation",
      description:
        "Create and manage educational materials, tasks, and structured content.",
      position: "left",
      getElement: () => document.querySelector(".home-side-action.content-action"),
      beforeShow: prepareRightSidebar,
    },
    {
      title: "Teacher-Student Space",
      description:
        "Open the communication workspace for course discussions and collaboration.",
      position: "left",
      getElement: () => document.querySelector(".home-side-action.communication-action"),
      beforeShow: prepareRightSidebar,
    },
  ];

  const communitySteps = [
    {
      title: "Create Discussion",
      description:
        "Start a new discussion thread and ask your question in the community.",
      position: "left",
      getElement: () => document.querySelector(".home-side-action.forum-create-action"),
      beforeShow: prepareRightSidebar,
    },
    {
      title: "My Discussions",
      description:
        "Review and manage the discussions you have already created.",
      position: "left",
      getElement: () => document.querySelector(".home-side-action.forum-manage-action"),
      beforeShow: prepareRightSidebar,
    },
    {
      title: "Browse Forums",
      description:
        "Explore all community discussions and join existing conversations.",
      position: "left",
      getElement: () => document.querySelector(".home-side-action.forum-browse-action"),
      beforeShow: prepareRightSidebar,
    },
  ];

  const rightSidebarFooterSteps = [
    {
      title: "Floating Bot",
      description:
        "This assistant stays at the bottom-right. Open it anytime for help.",
      position: "right",
      getElement: () => document.querySelector(".chatbot-floating-icon"),
      beforeShow: prepareRightSidebar,
    },
  ];

  const centerStageSteps = [
    {
      title: "Smart Search",
      description:
        "Search pages, courses, and content from here, or ask your question directly.",
      position: "bottom",
      getElement: () => document.querySelector(".home-center-search"),
      beforeShow: prepareCenterStage,
    },
    {
      title: "Flashcards",
      description:
        "Start with compact concept cards to build fast recall and confidence.",
      position: "right",
      getElement: () => document.querySelector(".card.flash"),
      beforeShow: async () => {
        await prepareCenterStage();
        await ensureCardInCenter("flash");
      },
    },
    {
      title: "Education",
      description:
        "Continue with guided lessons, quizzes, notes, and videos.",
      position: "left",
      getElement: () => document.querySelector(".card.education"),
      beforeShow: async () => {
        await prepareCenterStage();
        await ensureCardInCenter("education");
      },
    },
    {
      title: "LLM-Agent-Controller",
      description:
        "Use the AI controller to solve problems step-by-step or request direct solutions.",
      position: "left",
      getElement: () => document.querySelector(".card.controller"),
      beforeShow: async () => {
        await prepareCenterStage();
        await ensureCardInCenter("controller");
      },
    },
    {
      title: "Guided Journey",
      description:
        "Use this floating key to jump straight into your latest unlocked lesson.",
      position: "left",
      getElement: () => document.querySelector(".journey-floating-key"),
      beforeShow: prepareCenterStage,
    },
  ];

  const teacherCoursesStep = {
    title: "Teacher Courses",
    description:
      "Access your private teacher course workspace to build and manage classes.",
    position: "left",
    getElement: () => document.querySelector(".home-side-action.teacher-courses-action"),
    beforeShow: prepareRightSidebar,
  };

  const rightSidebarSteps = [
    ...rightSidebarHeaderSteps,
    ...quickActionSteps,
    ...(showTeacherCourses ? [teacherCoursesStep] : []),
    ...communitySteps,
    ...rightSidebarFooterSteps,
  ];

  const steps = [
    ...leftSidebarSteps,
    ...rightSidebarSteps,
    ...centerStageSteps,
  ];

  return {
    active,
    step,
    steps,
    start: () => {
      if (typeof onTourStart === "function") {
        onTourStart();
      }
      setActive(true);
      setStep(0);
    },
    next: () => {
      if (step < steps.length - 1) setStep(step + 1);
      else {
        if (typeof onTourEnd === "function") {
          onTourEnd();
        }
        setActive(false);
        setStep(0);
      }
    },
    prev: () => step > 0 && setStep(step - 1),
    skip: () => {
      if (typeof onTourEnd === "function") {
        onTourEnd();
      }
      setActive(false);
      setStep(0);
    },
  };
};

export default useHelpTour;
