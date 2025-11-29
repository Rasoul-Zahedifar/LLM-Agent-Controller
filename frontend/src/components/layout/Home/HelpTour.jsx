// frontend/src/components/layout/Home/HelpTour.jsx

import { useEffect, useLayoutEffect, useState } from "react";

const HelpTour = ({ active, step, steps, next, prev, skip }) => {
  const [style, setStyle] = useState({});
  const [pos, setPos] = useState("right");

  useLayoutEffect(() => {
    if (!active) return;

    const target = steps[step].getElement();
    if (!target) return;

    const rect = target.getBoundingClientRect();
    const tooltipWidth = 280;
    const tooltipHeight = 200;
    const margin = 20;

    const spaceRight = window.innerWidth - rect.right;
    const spaceLeft = rect.left;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let position = steps[step].position;
    let resultStyle = { zIndex: 2000 };

    if (position === 'right' && spaceRight >= tooltipWidth + margin) {
      resultStyle.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
      resultStyle.left = `${rect.right + margin}px`;
    } else if (position === 'left' && spaceLeft >= tooltipWidth + margin) {
      resultStyle.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
      resultStyle.left = `${rect.left - tooltipWidth - margin}px`;
    } else if (spaceBelow >= tooltipHeight + margin) {
      position = 'bottom';
      resultStyle.top = `${rect.bottom + margin}px`;
      resultStyle.left = `${rect.left + rect.width / 2 - tooltipWidth / 2}px`;
    } else if (spaceAbove >= tooltipHeight + margin) {
      position = 'top';
      resultStyle.bottom = `${window.innerHeight - rect.top + margin}px`;
      resultStyle.left = `${rect.left + rect.width / 2 - tooltipWidth / 2}px`;
    } else {
      position = 'center';
      resultStyle.top = `${window.innerHeight / 2 - tooltipHeight / 2}px`;
      resultStyle.left = `${window.innerWidth / 2 - tooltipWidth / 2}px`;
    }

    // Clamp to viewport
    if (resultStyle.top !== undefined) {
      let top = parseFloat(resultStyle.top);
      if (top < 0) resultStyle.top = '0px';
      if (top + tooltipHeight > window.innerHeight)
        resultStyle.top = `${window.innerHeight - tooltipHeight}px`;
    }
    if (resultStyle.left !== undefined) {
      let left = parseFloat(resultStyle.left);
      if (left < 0) resultStyle.left = '0px';
      if (left + tooltipWidth > window.innerWidth)
        resultStyle.left = `${window.innerWidth - tooltipWidth}px`;
    }

    setStyle(resultStyle);
    setPos(position);
  }, [active, step, steps]);

  // Highlight logic
  useEffect(() => {
    if (!active) {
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
  }, [active, step, steps]);

  if (!active) return null;

  return (
    <div className="help-overlay">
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