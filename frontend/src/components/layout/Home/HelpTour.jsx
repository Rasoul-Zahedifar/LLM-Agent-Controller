// frontend/src/components/layout/Home/HelpTour.jsx

import { useEffect, useLayoutEffect, useState, useRef } from "react";

const HelpTour = ({ active, step, steps, next, prev, skip }) => {
  const [style, setStyle] = useState({});
  const [pos, setPos] = useState("right");
  const overlayRef = useRef(null);

  useLayoutEffect(() => {
    if (!active) return;

    const target = steps[step].getElement();
    if (!target) return;

    const rect = target.getBoundingClientRect();

    // Responsive tooltip dimensions
    const isSmallScreen = window.innerWidth < 768;
    const tooltipWidth = isSmallScreen ? 220 : 260;
    const tooltipHeight = isSmallScreen ? 140 : 160;
    const margin = isSmallScreen ? 12 : 16;

    const spaceRight = window.innerWidth - rect.right;
    const spaceLeft = rect.left;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let position = steps[step].position;
    let resultStyle = { zIndex: 10000 };

    const edgeMargin = isSmallScreen ? 16 : 24; // Responsive margin from viewport edges

    if (position === 'right' && spaceRight >= tooltipWidth + margin + edgeMargin) {
      resultStyle.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
      resultStyle.left = `${rect.right + margin}px`;
    } else if (position === 'left' && spaceLeft >= tooltipWidth + margin + edgeMargin) {
      resultStyle.top = `${rect.top + rect.height / 2 - tooltipHeight / 2}px`;
      resultStyle.left = `${rect.left - tooltipWidth - margin}px`;
    } else if (spaceBelow >= tooltipHeight + margin + edgeMargin) {
      position = 'bottom';
      resultStyle.top = `${rect.bottom + margin}px`;
      resultStyle.left = `${rect.left + rect.width / 2 - tooltipWidth / 2}px`;
    } else if (spaceAbove >= tooltipHeight + margin + edgeMargin) {
      position = 'top';
      resultStyle.bottom = `${window.innerHeight - rect.top + margin}px`;
      resultStyle.left = `${rect.left + rect.width / 2 - tooltipWidth / 2}px`;
    } else {
      position = 'center';
      // For small screens, position more towards the top to avoid covering content
      const centerTop = isSmallScreen ?
        Math.max(edgeMargin, window.innerHeight * 0.3 - tooltipHeight / 2) :
        window.innerHeight / 2 - tooltipHeight / 2;
      resultStyle.top = `${centerTop}px`;
      resultStyle.left = `${window.innerWidth / 2 - tooltipWidth / 2}px`;
    }

    // Clamp to viewport with margin from edges (edgeMargin already defined above)

    if (resultStyle.top !== undefined) {
      let top = parseFloat(resultStyle.top);
      top = Math.max(edgeMargin, Math.min(top, window.innerHeight - tooltipHeight - edgeMargin));
      resultStyle.top = `${top}px`;
    }
    if (resultStyle.left !== undefined) {
      let left = parseFloat(resultStyle.left);
      // Ensure tooltip never goes beyond right edge with margin
      left = Math.max(edgeMargin, Math.min(left, window.innerWidth - tooltipWidth - edgeMargin));
      resultStyle.left = `${left}px`;
    }

    // Additional check: if tooltip would extend beyond right edge, adjust position
    if (resultStyle.left !== undefined && resultStyle.top !== undefined) {
      const currentLeft = parseFloat(resultStyle.left);
      const currentTop = parseFloat(resultStyle.top);

      // If tooltip extends beyond right edge, move it left
      if (currentLeft + tooltipWidth > window.innerWidth - edgeMargin) {
        resultStyle.left = `${window.innerWidth - tooltipWidth - edgeMargin}px`;
      }

      // If tooltip extends beyond bottom edge, move it up
      if (currentTop + tooltipHeight > window.innerHeight - edgeMargin) {
        resultStyle.top = `${window.innerHeight - tooltipHeight - edgeMargin}px`;
      }
    }

    setStyle(resultStyle);
    setPos(position);

    // Auto-scroll to target element if it's outside viewport
    if (active && target) {
      const targetRect = target.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;

      // Different scrolling logic for mobile vs desktop
      if (isSmallScreen) {
        // Mobile: Smart positioning based on tooltip location
        const targetCenter = targetRect.top + targetRect.height / 2;
        let idealPosition;

        // Position target based on tooltip position for maximum visibility
        switch(position) {
          case 'top':
            idealPosition = viewportHeight * 0.6; // Lower middle for top tooltip
            break;
          case 'bottom':
            idealPosition = viewportHeight * 0.3; // Upper middle for bottom tooltip
            break;
          case 'left':
          case 'right':
            idealPosition = viewportHeight * 0.4; // Middle for side tooltips
            break;
          default: // center
            idealPosition = viewportHeight * 0.25; // Upper quarter for center tooltip
        }

        // Only scroll if target is significantly off position
        if (Math.abs(targetCenter - idealPosition) > 80) {
          const scrollTo = window.scrollY + targetCenter - idealPosition;
          window.scrollTo({
            top: Math.max(0, scrollTo),
            behavior: 'smooth'
          });
        }
      } else {
        // Desktop: Smart scrolling with tooltip space consideration
        const scrollMargin = 100; // Extra margin for better visibility

        // Calculate tooltip space needed based on position
        const tooltipSpace = position === 'right' ? tooltipWidth + margin + edgeMargin :
                           position === 'left' ? tooltipWidth + margin + edgeMargin :
                           tooltipHeight + margin + edgeMargin;

        let scrollTop = window.scrollY;

        // Vertical scrolling with tooltip consideration
        if (targetRect.top < scrollMargin) {
          // Target is above viewport
          scrollTop = window.scrollY + targetRect.top - scrollMargin;
        } else if (targetRect.bottom > viewportHeight - scrollMargin) {
          // Target is below viewport
          scrollTop = window.scrollY + targetRect.bottom - viewportHeight + scrollMargin;
        }

        // Additional vertical adjustment for tooltip space
        if (position === 'top' && targetRect.top < tooltipSpace) {
          // Need more space above for tooltip
          scrollTop = window.scrollY + targetRect.top - tooltipSpace;
        } else if (position === 'bottom' && viewportHeight - targetRect.bottom < tooltipSpace) {
          // Need more space below for tooltip
          scrollTop = window.scrollY + targetRect.bottom - viewportHeight + tooltipSpace;
        }

        // Horizontal scrolling for side tooltips
        let scrollLeft = window.scrollX;
        if (position === 'right' && viewportWidth - targetRect.right < tooltipSpace) {
          // Need more space on the right
          scrollLeft = window.scrollX + targetRect.right - viewportWidth + tooltipSpace;
        } else if (position === 'left' && targetRect.left < tooltipSpace) {
          // Need more space on the left
          scrollLeft = window.scrollX + targetRect.left - tooltipSpace;
        }

        // Apply smooth scrolling
        if (scrollTop !== window.scrollY || scrollLeft !== window.scrollX) {
          window.scrollTo({
            top: Math.max(0, scrollTop),
            left: Math.max(0, scrollLeft),
            behavior: 'smooth'
          });
        }
      }
    }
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

  // Handle outside click to close help tour
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (overlayRef.current && !overlayRef.current.contains(event.target)) {
        skip();
      }
    };

    if (active) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [active, skip]);

  if (!active) return null;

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