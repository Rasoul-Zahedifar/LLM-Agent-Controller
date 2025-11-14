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

    // Compute tooltip position
    let position = steps[step].position;
    let resultStyle = { zIndex: 2000 };

    if (position === "right") {
      resultStyle.left = rect.right + margin;
      resultStyle.top = rect.top + rect.height / 2 - tooltipHeight / 2;
    } else if (position === "left") {
      resultStyle.left = rect.left - tooltipWidth - margin;
      resultStyle.top = rect.top + rect.height / 2 - tooltipHeight / 2;
    }

    setStyle(resultStyle);
    setPos(position);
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
