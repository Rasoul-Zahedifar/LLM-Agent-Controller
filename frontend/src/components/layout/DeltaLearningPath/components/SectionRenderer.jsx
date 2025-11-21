// frontend/src/components/layout/DeltaLearningPath/components/SectionRenderer.jsx

import React from "react";
import { LESSONS } from "../config/lessonConfig";

import VideoSection from "./VideoSection";
import NotesSection from "./NotesSection";
import QuestionBankSection from "./QuestionBankSection";
import QuizSection from "./QuizSection";
import SuggestedSection from "./SuggestedSection";

// helper برای استایل سوئیچ بین سکشن‌ها
const paneStyle = (isVisible) => ({
  position: "absolute",
  inset: 0,
  overflow: "auto",
  opacity: isVisible ? 1 : 0,
  visibility: isVisible ? "visible" : "hidden",
  pointerEvents: isVisible ? "auto" : "none",
  transition: "opacity 0.25s ease",
});

export default function SectionRenderer({
  section,
  lessonId,
  videoURL,
  suggested,
  quizResetKeys,
  onQuizComplete,
  onQuizReset,
}) {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
      }}
    >
      {/* Video – فقط برای درس فعلی */}
      <div style={paneStyle(section === "video")}>
        <VideoSection videoURL={videoURL} />
      </div>

      {/* Notes – فقط برای درس فعلی */}
      <div style={paneStyle(section === "notes")}>
        <NotesSection lessonId={lessonId} />
      </div>

      {/* Question Bank – فقط برای درس فعلی */}
      <div style={paneStyle(section === "qb")}>
        <QuestionBankSection lessonId={lessonId} />
      </div>

      {/* Quiz – برای هر درس یک QuizSection جدا، فقط یکی نمایش */}
      {LESSONS.map((l) => {
        const isCurrentLesson = l.id === lessonId;
        const resetKeyForLesson = quizResetKeys?.[l.id] || 0;

        return (
          <div
            key={l.id}
            style={paneStyle(section === "quiz" && isCurrentLesson)}
          >
            <QuizSection
              lessonId={l.id}
              resetKey={resetKeyForLesson}
              onQuizComplete={onQuizComplete}
              onQuizReset={onQuizReset}
            />
          </div>
        );
      })}

      {/* Suggested – فقط برای درس فعلی */}
      <div style={paneStyle(section === "suggested")}>
        <SuggestedSection videos={suggested} />
      </div>
    </div>
  );
}
