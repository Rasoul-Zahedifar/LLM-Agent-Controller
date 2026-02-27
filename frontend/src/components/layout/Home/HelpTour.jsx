// frontend/src/components/layout/Home/HelpTour.jsx

import { useEffect, useLayoutEffect, useState, useRef } from "react";

const COMPACT_LAYOUT_BREAKPOINT = 1000;

const scrollTargetIntoView = (target, isCompactScreen) => {
  if (!isCompactScreen) return;

  const container = target.closest(
    ".home-sidebar-scroll, .home-left-sidebar .home-sidebar-panel, .home-right-sidebar .home-sidebar-panel"
  );

  if (container instanceof HTMLElement) {
    const targetRect = target.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const offset = targetRect.top - containerRect.top;
    const centeredTop =
      container.scrollTop + offset - (containerRect.height - targetRect.height) / 2;
    container.scrollTop = Math.max(0, centeredTop);
    return;
  }
};

const HelpTour = ({ active, step, steps, next, prev, skip }) => {
  const [style, setStyle] = useState({});
  const [pos, setPos] = useState("right");
  const [preparedStep, setPreparedStep] = useState(-1);
  const [isPreparing, setIsPreparing] = useState(false);
  const overlayRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const prepareStep = async () => {
      if (!active || !steps[step]) {
        setPreparedStep(-1);
        setIsPreparing(false);
        return;
      }

      setIsPreparing(true);
      setPreparedStep(-1);

      try {
        if (typeof steps[step].beforeShow === "function") {
          await steps[step].beforeShow();
        }

        for (let retry = 0; retry < 10; retry += 1) {
          if (cancelled) return;

          const target = steps[step].getElement();
          if (target) break;

          await new Promise((resolve) => {
            window.setTimeout(resolve, 80);
          });
        }

        if (!cancelled) {
          setPreparedStep(step);
        }
      } finally {
        if (!cancelled) {
          setIsPreparing(false);
        }
      }
    };

    prepareStep();

    return () => {
      cancelled = true;
    };
  }, [active, step, steps]);

  useLayoutEffect(() => {
    if (!active || preparedStep !== step || !steps[step]) return;

    const target = steps[step].getElement();
    if (!target) return;

    const isCompactForScroll = window.innerWidth <= COMPACT_LAYOUT_BREAKPOINT;
    // On compact layouts, scroll only internal containers to avoid page jump after resize.
    scrollTargetIntoView(target, isCompactForScroll);

    const updateTooltipPosition = () => {
      const isCompactScreen = window.innerWidth <= COMPACT_LAYOUT_BREAKPOINT;
      const isRightSidebarTarget = target.closest(".home-right-sidebar") !== null;
      const isLeftSidebarTarget = target.closest(".home-left-sidebar") !== null;

      const rect = target.getBoundingClientRect();
      const edgeMargin = isCompactScreen ? 12 : 24;
      const availableWidth = Math.max(180, window.innerWidth - edgeMargin * 2);
      const tooltipWidth = Math.min(isCompactScreen ? 320 : 260, availableWidth);
      const tooltipHeight = isCompactScreen ? 190 : 160;
      const margin = isCompactScreen ? 10 : 16;
      const sideGap =
        !isCompactScreen && (isRightSidebarTarget || isLeftSidebarTarget)
          ? margin + 10
          : margin;

      const spaceRight = window.innerWidth - rect.right;
      const spaceLeft = rect.left;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;

      let position = steps[step].position;
      if (!isCompactScreen && isRightSidebarTarget) {
        position = "left";
      } else if (!isCompactScreen && isLeftSidebarTarget) {
        position = "right";
      }
      let resultStyle = { zIndex: 10000, width: `${tooltipWidth}px` };

      if (
        !isCompactScreen &&
        position === "right" &&
        spaceRight >= tooltipWidth + sideGap + edgeMargin
      ) {
        resultStyle.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
        resultStyle.left = `${rect.right + sideGap}px`;
      } else if (
        !isCompactScreen &&
        position === "left" &&
        spaceLeft >= tooltipWidth + sideGap + edgeMargin
      ) {
        resultStyle.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
        resultStyle.left = `${rect.left - tooltipWidth - sideGap}px`;
      } else if (
        !isCompactScreen &&
        position === "left" &&
        spaceRight >= tooltipWidth + sideGap + edgeMargin
      ) {
        position = "right";
        resultStyle.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
        resultStyle.left = `${rect.right + sideGap}px`;
      } else if (
        !isCompactScreen &&
        position === "right" &&
        spaceLeft >= tooltipWidth + sideGap + edgeMargin
      ) {
        position = "left";
        resultStyle.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
        resultStyle.left = `${rect.left - tooltipWidth - sideGap}px`;
      } else if (spaceBelow >= tooltipHeight + margin + edgeMargin) {
        position = "bottom";
        resultStyle.top = `${rect.bottom + margin}px`;
        resultStyle.left = `${rect.left + rect.width / 2 - tooltipWidth / 2}px`;
      } else if (spaceAbove >= tooltipHeight + margin + edgeMargin) {
        position = "top";
        resultStyle.top = `${rect.top - tooltipHeight - margin}px`;
        resultStyle.left = `${rect.left + rect.width / 2 - tooltipWidth / 2}px`;
      } else {
        position = "center";
        const centerTop = isCompactScreen
          ? Math.max(edgeMargin, window.innerHeight * 0.25)
          : window.innerHeight / 2 - tooltipHeight / 2;
        resultStyle.top = `${centerTop}px`;
        resultStyle.left = `${window.innerWidth / 2 - tooltipWidth / 2}px`;
      }

      if (resultStyle.top !== undefined) {
        let top = parseFloat(resultStyle.top);
        top = Math.max(edgeMargin, Math.min(top, window.innerHeight - tooltipHeight - edgeMargin));
        resultStyle.top = `${top}px`;
      }

      if (resultStyle.left !== undefined) {
        let left = parseFloat(resultStyle.left);
        left = Math.max(edgeMargin, Math.min(left, window.innerWidth - tooltipWidth - edgeMargin));
        resultStyle.left = `${left}px`;
      }

      setStyle(resultStyle);
      setPos(position);
    };

    updateTooltipPosition();

    window.addEventListener("resize", updateTooltipPosition);
    window.addEventListener("orientationchange", updateTooltipPosition);
    window.addEventListener("scroll", updateTooltipPosition, true);

    return () => {
      window.removeEventListener("resize", updateTooltipPosition);
      window.removeEventListener("orientationchange", updateTooltipPosition);
      window.removeEventListener("scroll", updateTooltipPosition, true);
    };
  }, [active, preparedStep, step, steps]);

  // Highlight logic
  useEffect(() => {
    if (!active || preparedStep !== step) {
      document.querySelectorAll('.highlighted').forEach(el => el.classList.remove('highlighted'));
      return;
    }

    const target = steps[step].getElement();
    if (!target) return;

    document.querySelectorAll('.highlighted').forEach(el => el.classList.remove('highlighted'));
    target.classList.add('highlighted');

    return () => {
      document.querySelectorAll('.highlighted').forEach(el => el.classList.remove('highlighted'));
    };
  }, [active, preparedStep, step, steps]);

  // Global body class so elements outside Home (like floating chatbot) can react to help tour state
  useEffect(() => {
    if (active) {
      document.body.classList.add("help-active-global");
    } else {
      document.body.classList.remove("help-active-global");
    }

    return () => {
      document.body.classList.remove("help-active-global");
    };
  }, [active]);

  if (!active || !steps[step] || isPreparing || preparedStep !== step) return null;

  return (
    <div className="help-overlay" ref={overlayRef}>
      <div className={`help-tooltip ${pos}`} style={style}>
        <h3>{steps[step].title}</h3>
        <p>{steps[step].description}</p>

        <div className="help-controls">
          <button onClick={prev} disabled={step === 0}>Back</button>
          <button onClick={next}>
            {step === steps.length - 1 ? "Finish" : "Next"}
          </button>
          <button onClick={skip}>Skip</button>
        </div>
      </div>
    </div>
  );
};

export default HelpTour;
