// frontend/src/components/layout/DeltaLearningPath/components/VideoSection.jsx

import React, { useState, useRef } from "react";
import Avatar from "../../../avatar/avatar";
import VideoPlayer from "../../../video/VideoPlayer";

export default function VideoSection({
  videoURL,
  onVideoTimeUpdate,
  shouldPause,
  modelPath = "/models/male_avatar_num1.glb",
}) {
  const videoPlayerRef = useRef(null);
  const [bodyAnimation, setBodyAnimation] = useState('hello');
  const [faceAnimation, setFaceAnimation] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);

  // Update animation based on play/pause + time
  const handleTimeUpdate = (time) => {
    setCurrentTime(time);
    if (onVideoTimeUpdate) onVideoTimeUpdate(time);
  };

  const handlePlayStateChange = (playing) => {
    if (currentTime === 0) {
      setBodyAnimation('hello');
      setFaceAnimation(null);
    } else if (playing) {
      setBodyAnimation('teaching');
      setFaceAnimation('speaking');
    } else {
      setBodyAnimation('Idle');
      setFaceAnimation(null);
    }
  };

  return (
    <div style={{ padding: "clamp(16px, 3vw, 32px)", display: "flex", justifyContent: "center" }}>
      {/* Relative wrapper keeps avatar positioned over the video box */}
      <div style={{ position: "relative", width: "100%", maxWidth: "960px" }}>
        <div
          style={{
            background: "#fff",
            padding: "clamp(12px, 2vw, 24px)",
            borderRadius: "12px",
            boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
          }}
        >
          <VideoPlayer
            videoURL={videoURL}
            setCurrentTime={handleTimeUpdate}
            shouldPause={shouldPause}
            onPlayStateChange={handlePlayStateChange}
            ref={videoPlayerRef}
          />
        </div>

        <Avatar
          isVisible={true}
          position="video-overlay"
          bodyAnimation={bodyAnimation}
          faceAnimation={faceAnimation}
          modelPath={modelPath}
        />
      </div>
    </div>
  );
}
