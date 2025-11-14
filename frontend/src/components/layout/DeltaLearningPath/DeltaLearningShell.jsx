// frontend/src/components/learning/DeltaLearningPath/DeltaLearningShell.jsx
import React, { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";

import { PageDataContext } from "../../../PageDataContext";

import { LESSONS } from "./config/lessonConfig";
import { VIDEO_URLS } from "./config/videoConfig";
import { suggestedVideos } from "./config/suggestedVideoConfig";

import Sidebar from "./components/Sidebar";
import StageHeader from "./components/StageHeader";
import SectionRenderer from "./components/SectionRenderer";
import LockedLessonModal from "./components/LockedLessonModal";

export default function DeltaLearningShell({ backTo = "/" }) {
  const navigate = useNavigate();
  const pageData = useContext(PageDataContext);

  const [activeLesson, setActiveLesson] = useState(LESSONS[0].id);
  const [section, setSection] = useState("video");

  const [quizScores, setQuizScores] = useState(() => {
    const s = localStorage.getItem("deltaLearningQuizScores");
    return s ? JSON.parse(s) : {};
  });

  const [locked, setLocked] = useState(() => {
    const s = localStorage.getItem("deltaLearningLockedLessons");
    if (s) return JSON.parse(s);

    const locks = {};
    LESSONS.forEach((l, i) => {
      if (i === 0) locks[l.id] = false;
      else locks[l.id] = true;
    });
    return locks;
  });

  const [lockedModal, setLockedModal] = useState({
    open: false,
    previous: null,
  });

  const [quizResetKeys, setQuizResetKeys] = useState({});

  useEffect(() => {
    localStorage.setItem("deltaLearningQuizScores", JSON.stringify(quizScores));
  }, [quizScores]);

  useEffect(() => {
    localStorage.setItem("deltaLearningLockedLessons", JSON.stringify(locked));
  }, [locked]);

  const lesson = LESSONS.find((l) => l.id === activeLesson);

  const unlockNextLesson = (lessonId) => {
    const idx = LESSONS.findIndex((l) => l.id === lessonId);
    if (idx === -1 || idx === LESSONS.length - 1) return;

    const next = LESSONS[idx + 1];
    setLocked((p) => ({ ...p, [next.id]: false }));
  };

  const handleQuizComplete = (lessonId, score, total) => {
    const percentage = total > 0 ? (score / total) * 100 : 0;

    setQuizScores((prev) => ({
      ...prev,
      [lessonId]: { score, total, percentage },
    }));

    if (percentage >= 70) unlockNextLesson(lessonId);
  };

  const handleLessonClick = (lessonId) => {
    if (locked[lessonId]) {
      const idx = LESSONS.findIndex((l) => l.id === lessonId);
      const previous = idx > 0 ? LESSONS[idx - 1] : null;

      setLockedModal({
        open: true,
        previous,
      });
      return;
    }
    setActiveLesson(lessonId);
    setSection("video");
  };

  const handleGoToQuiz = () => {
    setLockedModal({ open: false, previous: null });
    if (lockedModal.previous) {
      setActiveLesson(lockedModal.previous.id);
      setSection("quiz");
    }
  };

  const handleQuizReset = (lessonId) => {
    setQuizScores((prev) => {
      const n = { ...prev };
      delete n[lessonId];
      return n;
    });

    const idx = LESSONS.findIndex((l) => l.id === lessonId);
    if (idx < LESSONS.length - 1) {
      const newLocked = { ...locked };
      for (let i = idx + 1; i < LESSONS.length; i++) {
        newLocked[LESSONS[i].id] = true;
      }
      setLocked(newLocked);
    }

    pageData.setPageData({});

    setQuizResetKeys((prev) => ({
      ...prev,
      [lessonId]: (prev[lessonId] || 0) + 1,
    }));
  };

  return (
    <div
      style={{
        display: "flex",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        background: "#f5f6fa",
      }}
    >
      <Sidebar
        lessons={LESSONS}
        activeLesson={activeLesson}
        locked={locked}
        scores={quizScores}
        onSelectLesson={handleLessonClick}
        section={section}
        onSectionChange={setSection}
      />

      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <div
          style={{
            padding: "12px",
            borderBottom: "1px solid rgba(0,0,0,0.1)",
            background: "#fff",
            display: "flex",
            alignItems: "center",
          }}
        >
          <button
            onClick={() => navigate(backTo)}
            style={{
              padding: "8px 14px",
              border: "1px solid #ccc",
              background: "#fff",
              borderRadius: "6px",
              cursor: "pointer",
              marginRight: "16px",
            }}
          >
            ← Back
          </button>
          <strong>DELTA Journey</strong>
        </div>

        <StageHeader lesson={lesson} section={section} />

        <div style={{ flex: 1, overflow: "auto" }}>
          <SectionRenderer
            section={section}
            lessonId={lesson.id}
            videoURL={VIDEO_URLS[lesson.id]?.videoURL}
            suggested={suggestedVideos[lesson.id]}
            quizResetKey={quizResetKeys[lesson.id] || 0}
            onQuizComplete={handleQuizComplete}
            onQuizReset={handleQuizReset}
          />
        </div>
      </div>

      <LockedLessonModal
        open={lockedModal.open}
        previousLesson={lockedModal.previous}
        onClose={() => setLockedModal({ open: false, previous: null })}
        onGoToQuiz={handleGoToQuiz}
      />
    </div>
  );
}
