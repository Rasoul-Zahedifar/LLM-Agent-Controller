// frontend/src/components/layout/Home/CardGrid.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Card from "./Card";

import flashIcon from "../../../assets/static/appUI/flashcards.png";
import controllerIcon from "../../../assets/static/appUI/controller_solver.png";
import bookIcon from "../../../assets/static/appUI/education.png";

import {
  CAROUSEL_DURATION_MS,
  DEFAULT_CAROUSEL_LAYOUT,
  easeCarousel,
  getCardOffset,
  getCardStyle,
  readCarouselLayout,
} from "./carouselLayout";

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
  const [animProgress, setAnimProgress] = useState(null);
  const [animDirection, setAnimDirection] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [layout, setLayout] = useState(DEFAULT_CAROUSEL_LAYOUT);

  const cardsRef = useRef(null);
  const rafRef = useRef(null);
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
  const isAnimating = animProgress !== null;

  const normalize = (value) => ((value % total) + total) % total;

  const refreshLayout = useCallback(() => {
    setLayout(readCarouselLayout(cardsRef.current));
  }, []);

  useEffect(() => {
    refreshLayout();
    const container = cardsRef.current;
    if (!container) return undefined;

    const observer = new ResizeObserver(refreshLayout);
    observer.observe(container);
    window.addEventListener("resize", refreshLayout);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", refreshLayout);
    };
  }, [refreshLayout]);

  useEffect(
    () => () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    },
    []
  );

  const move = useCallback(
    (direction) => {
      if (disabled || isAnimating || direction === 0) return;

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reducedMotion) {
        setActiveIndex((prev) => normalize(prev + direction));
        return;
      }

      setAnimDirection(direction);
      setAnimProgress(0);

      const startedAt = performance.now();

      const tick = (now) => {
        const elapsed = now - startedAt;
        const linear = Math.min(elapsed / CAROUSEL_DURATION_MS, 1);
        const eased = easeCarousel(linear);

        setAnimProgress(eased);

        if (linear < 1) {
          rafRef.current = requestAnimationFrame(tick);
          return;
        }

        setActiveIndex((prev) => normalize(prev + direction));
        setAnimProgress(null);
        setAnimDirection(0);
        rafRef.current = null;
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [disabled, isAnimating, total]
  );

  const handleCardClick = (cardIndex) => {
    if (suppressClickRef.current) return;
    if (disabled || isAnimating) return;

    const offset = getCardOffset(cardIndex, activeIndex, total);

    if (Math.abs(offset) < 0.38) {
      cards[cardIndex].onOpen();
      return;
    }

    move(offset < 0 ? -1 : 1);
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

  const motionClass =
    animDirection < 0 ? "is-rotating-prev" : animDirection > 0 ? "is-rotating-next" : "";

  return (
    <div className="card-container stage-layout home-stage-layout">
      <button
        type="button"
        className={`stage-nav stage-nav-left home-stage-nav home-stage-nav-left ${animDirection < 0 ? "is-clicking" : ""}`}
        aria-label="Previous card"
        onClick={() => move(-1)}
        disabled={disabled || isAnimating}
      >
        <span aria-hidden="true">&lt;</span>
      </button>

      <div
        ref={cardsRef}
        className={`stage-cards home-stage-cards ${motionClass} ${isAnimating ? "is-animating" : ""} ${isDragging ? "is-dragging" : ""}`}
        onPointerDown={handlePointerDown}
      >
        {cards.map((card, cardIndex) => {
          const { isActive, ...layoutStyle } = getCardStyle(
            cardIndex,
            activeIndex,
            total,
            isAnimating ? animDirection : 0,
            isAnimating ? animProgress : null,
            layout
          );

          return (
            <Card
              key={card.key}
              cardClass={card.cardClass}
              stage={card.stage}
              label={card.label}
              description={card.description}
              icon={card.icon}
              disabled={disabled}
              onClick={() => handleCardClick(cardIndex)}
              isActive={isActive}
              layoutStyle={layoutStyle}
            />
          );
        })}
      </div>

      <button
        type="button"
        className={`stage-nav stage-nav-right home-stage-nav home-stage-nav-right ${animDirection > 0 ? "is-clicking" : ""}`}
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
