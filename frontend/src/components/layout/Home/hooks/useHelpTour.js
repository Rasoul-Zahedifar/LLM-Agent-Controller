// frontend/src/components/layout/Home/hooks/useHelpTour.js

import { useState } from "react";

const useHelpTour = () => {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);

  const steps = [
    {
      title: "Flash Card",
      description: "Review subjects using flashcards.",
      position: "right",
      getElement: () => document.querySelector(".card.flash"),
    },
    {
      title: "LLM-Agent-Controller",
      description: "Your AI teacher that solves problems with you.",
      position: "left",
      getElement: () => document.querySelector(".card.controller"),
    },
    {
      title: "Education",
      description: "Learn via videos, quizzes, notes and more.",
      position: "right",
      getElement: () => document.querySelector(".card.education"),
    },
    {
      title: "Feedback",
      description: "Send us your feedback anytime.",
      position: "right",
      getElement: () => document.querySelector(".bottom-icon-feedback"),
    },
    {
      title: "Search",
      description: "Find courses instantly.",
      position: "right",
      getElement: () => document.querySelector(".bottom-icon-search"),
    },
  ];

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
