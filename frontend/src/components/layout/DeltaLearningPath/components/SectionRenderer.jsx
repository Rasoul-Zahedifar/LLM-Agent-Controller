// frontend/src/components/layout/DeltaLearningPath/components/SectionRenderer.jsx

import React from "react";
import VideoSection from "./VideoSection";
import NotesSection from "./NotesSection";
import QuestionBankSection from "./QuestionBankSection";
import QuizSection from "./QuizSection";
import SuggestedSection from "./SuggestedSection";

export default function SectionRenderer({
  section,
  lessonId,
  videoURL,
  suggested,
  quizResetKey,
  onQuizComplete,
  onQuizReset,
}) {
  switch (section) {
    case "video":
      return <VideoSection videoURL={videoURL} />;

    case "notes":
      return <NotesSection lessonId={lessonId} />;

    case "qb":
      return <QuestionBankSection lessonId={lessonId} />;

    case "quiz":
      return (
        <QuizSection
          lessonId={lessonId}
          resetKey={quizResetKey}
          onQuizComplete={onQuizComplete}
          onQuizReset={onQuizReset}
        />
      );

    case "suggested":
      return <SuggestedSection videos={suggested} />;

    default:
      return null;
  }
}
