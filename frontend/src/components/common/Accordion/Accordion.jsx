// frontend/src/components/common/Accordion/Accordion.jsx

import{ useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import "./style/accordion.css"

const AccordionItem = ({ title, children }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="accordion-item">
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="accordion-header"
      >
        <span>{title}</span>
        <FaChevronDown
          className={`accordion-icon ${isOpen ? "open" : ""}`}
        />
      </div>

      <div className={`accordion-content ${isOpen ? "open" : ""}`}>
        <div>{children}</div>
      </div>
    </div>
  );
};

const Accordion = ({items}) => {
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