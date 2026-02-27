// frontend/src/components/layout/Home/CardGrid.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import Card from "./Card";

import flashIcon from "../../../assets/static/appUI/flashcards.png";
import controllerIcon from "../../../assets/static/appUI/controller_solver.png";
import bookIcon from "../../../assets/static/appUI/education.png";

const CardGrid = ({
  disabled,
  onFlash,
  onEducation,
  onController,
}) => {
  const SWIPE_TRIGGER_PX = 56;
  const SWIPE_TOLERANCE_PX = 8;

  const cards = useMemo(
    () => [
      {
        key: "flash",
        cardClass: "flash",
        stage: "Stage 01",
        label: "Flashcards",
        description: "Rapid-memory drills to lock in key concepts.",
        icon: flashIcon,
        onOpen: onFlash,
      },
      {
        key: "education",
        cardClass: "education",
        stage: "Stage 02",
        label: "Education",
        description: "Structured lessons, quizzes, videos, and notes.",
        icon: bookIcon,
        onOpen: onEducation,
      },
      {
        key: "controller",
        cardClass: "controller",
        stage: "Stage 03",
        label: "LLM-Agent-Controller",
        description: "Solve, reason, and iterate with your AI tutor.",
        icon: controllerIcon,
        onOpen: onController,
      },
    ],
    [onController, onEducation, onFlash]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [motion, setMotion] = useState(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const motionTimerRef = useRef(null);
  const pointerListenersCleanupRef = useRef(null);
  const pointerRef = useRef({
    isDown: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    deltaX: 0,
    deltaY: 0,
    moved: false,
  });
  const suppressClickRef = useRef(false);
  const total = cards.length;

  const normalize = (value) => ((value % total) + total) % total;
  const move = (direction) => {
    if (disabled || isAnimating) return;
    setIsAnimating(true);
    setMotion(direction < 0 ? "prev" : "next");
    if (motionTimerRef.current) {
      clearTimeout(motionTimerRef.current);
    }
    motionTimerRef.current = setTimeout(() => {
      setMotion(null);
      setIsAnimating(false);
      motionTimerRef.current = null;
    }, 700);
    setActiveIndex((prev) => normalize(prev + direction));
  };

  useEffect(
    () => () => {
      if (motionTimerRef.current) {
        clearTimeout(motionTimerRef.current);
      }
    },
    []
  );

  const positions = [
    { slot: "left", index: normalize(activeIndex - 1) },
    { slot: "center", index: normalize(activeIndex) },
    { slot: "right", index: normalize(activeIndex + 1) },
  ];

  const handleCardClick = (slot, cardIndex) => {
    if (suppressClickRef.current) return;
    if (disabled || isAnimating) return;
    if (slot === "center") {
      cards[cardIndex].onOpen();
      return;
    }
    move(slot === "left" ? -1 : 1);
  };

  const resetPointerState = () => {
    if (pointerListenersCleanupRef.current) {
      pointerListenersCleanupRef.current();
      pointerListenersCleanupRef.current = null;
    }
    pointerRef.current = {
      isDown: false,
      pointerId: null,
      startX: 0,
      startY: 0,
      deltaX: 0,
      deltaY: 0,
      moved: false,
    };
    setIsDragging(false);
  };

  const handlePointerDown = (event) => {
    if (disabled || isAnimating) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    pointerRef.current = {
      isDown: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      deltaX: 0,
      deltaY: 0,
      moved: false,
    };
    setIsDragging(true);

    const onPointerMove = (moveEvent) => {
      const pointer = pointerRef.current;
      if (!pointer.isDown || pointer.pointerId !== moveEvent.pointerId) return;

      const deltaX = moveEvent.clientX - pointer.startX;
      const deltaY = moveEvent.clientY - pointer.startY;
      pointer.deltaX = deltaX;
      pointer.deltaY = deltaY;

      if (Math.abs(deltaX) > SWIPE_TOLERANCE_PX && Math.abs(deltaX) > Math.abs(deltaY)) {
        pointer.moved = true;
        moveEvent.preventDefault();
      }
    };

    const onPointerEnd = (endEvent) => {
      const pointer = pointerRef.current;
      if (!pointer.isDown || pointer.pointerId !== endEvent.pointerId) return;

      const absX = Math.abs(pointer.deltaX);
      const absY = Math.abs(pointer.deltaY);
      const isHorizontal = absX > absY;

      if (pointer.moved) {
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }

      if (pointer.moved && isHorizontal && absX >= SWIPE_TRIGGER_PX) {
        move(pointer.deltaX < 0 ? 1 : -1);
      }

      resetPointerState();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    pointerListenersCleanupRef.current = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
    };
  };

  useEffect(
    () => () => {
      resetPointerState();
    },
    []
  );

  return (
    <div className="card-container stage-layout home-stage-layout">
      <button
        type="button"
        className={`stage-nav stage-nav-left home-stage-nav home-stage-nav-left ${motion === "prev" ? "is-clicking" : ""}`}
        aria-label="Previous card"
        onClick={() => move(-1)}
        disabled={disabled || isAnimating}
      >
        <span aria-hidden="true">&lt;</span>
      </button>

      <div
        className={`stage-cards home-stage-cards ${motion ? `is-moving-${motion}` : ""} ${isDragging ? "is-dragging" : ""}`}
        onPointerDown={handlePointerDown}
      >
        {positions.map(({ slot, index }) => {
          const card = cards[index];
          return (
            <Card
              key={card.key}
              cardClass={card.cardClass}
              stage={card.stage}
              label={card.label}
              description={card.description}
              icon={card.icon}
              disabled={disabled}
              onClick={() => handleCardClick(slot, index)}
              position={slot}
              isActive={slot === "center"}
            />
          );
        })}
      </div>

      <button
        type="button"
        className={`stage-nav stage-nav-right home-stage-nav home-stage-nav-right ${motion === "next" ? "is-clicking" : ""}`}
        aria-label="Next card"
        onClick={() => move(1)}
        disabled={disabled || isAnimating}
      >
        <span aria-hidden="true">&gt;</span>
      </button>
    </div>
  );
};

export default CardGrid;
