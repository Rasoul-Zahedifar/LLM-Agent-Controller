// frontend/src/components/common/Accordion/Accordion.jsx

import { useEffect, useRef, useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import { typesetMathInElement } from "../../../utils/mathJaxDom";
import "./style/accordion.css";

const AccordionItem = ({ title, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const panelRef = useRef(null);

  useEffect(() => {
    if (isOpen) setHasOpened(true);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !hasOpened || !panelRef.current) return undefined;
    const frame = window.requestAnimationFrame(() => {
      void typesetMathInElement(panelRef.current);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen, hasOpened]);

  return (
    <div className="accordion-item">
      <div onClick={() => setIsOpen(!isOpen)} className="accordion-header">
        <span>{title}</span>
        <FaChevronDown className={`accordion-icon ${isOpen ? "open" : ""}`} />
      </div>

      <div ref={panelRef} className={`accordion-content ${isOpen ? "open" : ""}`}>
        {hasOpened ? <div>{children}</div> : null}
      </div>
    </div>
  );
};

const Accordion = ({ items }) => {
  return (
    <div className="accordion">
      {items.map((item, index) => (
        <AccordionItem key={index} title={item.title}>
          {item.content}
        </AccordionItem>
      ))}
    </div>
  );
};

export default Accordion;
