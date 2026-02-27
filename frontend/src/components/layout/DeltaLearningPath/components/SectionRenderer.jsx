// frontend/src/components/layout/DeltaLearningPath/components/SectionRenderer.jsx

import React from "react";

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
  lessons,
  lessonId,
  videoURL,
  voiceGender,
  suggested,
  quizResetKeys,
  onQuizComplete,
  onQuizReset,
  onVideoTimeUpdate,
  shouldPauseVideo,
}) {
  const lessonList = Array.isArray(lessons) ? lessons : [];

  // Resolve avatar model path from user profile preferences
  const profile = JSON.parse(localStorage.getItem('userProfile') || '{}');
  const maleModel = `/models/${profile.avatar_3d_male || 'male_avatar_num1'}.glb`;
  const femaleModel = `/models/${profile.avatar_3d_female || 'female_avatar_num1'}.glb`;
  const avatarModelPath = voiceGender === 'female' ? femaleModel : maleModel;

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
        <VideoSection 
          videoURL={videoURL} 
          onVideoTimeUpdate={onVideoTimeUpdate}
          shouldPause={shouldPauseVideo}
          modelPath={avatarModelPath}
        />
      </div>

      {/* Notes – برای هر درس یک NotesSection جدا */}
      {lessonList.map((l) => {
        const isCurrentLesson = l.id === lessonId;

        return (
          <div
            key={`notes-${l.id}`}
            style={paneStyle(section === "notes" && isCurrentLesson)}
          >
            <NotesSection lessonId={l.id} />
          </div>
        );
      })}

      {/* Question Bank – برای هر درس یک QuestionBankSection جدا */}
      {lessonList.map((l) => {
        const isCurrentLesson = l.id === lessonId;

        return (
          <div
            key={`qb-${l.id}`}
            style={paneStyle(section === "qb" && isCurrentLesson)}
          >
            <QuestionBankSection lessonId={l.id} />
          </div>
        );
      })}

      {/* Quiz – برای هر درس یک QuizSection جدا، فقط یکی نمایش */}
      {lessonList.map((l) => {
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
