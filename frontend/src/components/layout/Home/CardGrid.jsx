// frontend/src/components/layout/Home/CardGrid.jsx
import React from "react";
import Card from "./Card";

import flashIcon from "../../../assets/static/appUI/flash1.png";
import controllerIcon from "../../../assets/static/appUI/controller_solver.svg";
import bookIcon from "../../../assets/static/appUI/book.svg";
import teacherCourseIcon from "../../../assets/static/appUI/teacher-courses.svg";

const CardGrid = ({
  disabled,
  onFlash,
  onController,
  onEducation,
  showTeacherCourses = false,
  onTeacherCourses,
}) => {
  return (
    <div className="card-container">
      <Card
        cardClass="flash"
        label="Flash Card"
        icon={flashIcon}
        disabled={disabled}
        onClick={onFlash}
      />
      <Card
        cardClass="controller"
        label="LLM-Agent-Controller"
        icon={controllerIcon}
        disabled={disabled}
        onClick={onController}
      />
      <Card
        cardClass="education"
        label="Education"
        icon={bookIcon}
        disabled={disabled}
        onClick={onEducation}
      />
      {showTeacherCourses ? (
        <Card
          cardClass="teacher-courses"
          label="Teacher Courses"
          icon={teacherCourseIcon}
          disabled={disabled}
          onClick={onTeacherCourses}
        />
      ) : null}
    </div>
  );
};

export default CardGrid;
