// frontend/src/components/layout/DeltaLearningPath/components/VideoSection.jsx

import React, { useState, useEffect, useRef } from "react";
// import avatar
import Avatar from "../../../avatar/avatar";
import VideoPlayer from "../../../video/VideoPlayer";

// Custom hook for responsive design
const useResponsive = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth;
      setIsMobile(width <= 768);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  return { isMobile };
};

export default function VideoSection({ videoURL, onVideoTimeUpdate, shouldPause }) {
  const { isMobile } = useResponsive();
  const videoPlayerRef = useRef(null);
  // presenting the initial animation which is saying hello by shaking hand
  // all animations are: Idle, hello, teaching, like, clapping, speaking
  const [bodyAnimation, setBodyAnimation] = useState('hello'); //
  const [faceAnimation, setFaceAnimation] = useState(null); //

  // Force re-render when mobile state changes
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    forceUpdate(prev => prev + 1);
  }, [isMobile]);

  // making a sequence of animations for output test
  const handleVideoTimeUpdate = (time) => {
    if (time == 0) {
      setBodyAnimation('hello');
      setFaceAnimation(null);
    }
    else if (time > 0 && time < 15) {
      setBodyAnimation('teaching');
      setFaceAnimation('speaking');
    } 
    else if (time >= 15 && time < 18.5) {
      setBodyAnimation('clapping');
      setFaceAnimation(null);
    }
    else if (time >= 18.5 && time < 22) {
      setBodyAnimation('like');
      setFaceAnimation(null);
    }
    else if (time >= 22) {
      setBodyAnimation('Idle');
      setFaceAnimation(null);
    }


    if (onVideoTimeUpdate) {
      onVideoTimeUpdate(time);
    }
  };

  // adding avatar to the video page and replacing video box to the top-right
  return (
    <>
      <div
        style={{
          padding: isMobile ? "16px" : "32px",
          display: "flex",
          justifyContent: "flex-end", //
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: isMobile ? "100%" : "800px", //
            background: "#fff",
            padding: isMobile ? "16px" : "24px",
            borderRadius: isMobile ? "8px" : "12px",
            boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
          }}
        >
          <VideoPlayer 
            videoURL={videoURL} 
            setCurrentTime={handleVideoTimeUpdate}
            shouldPause={shouldPause}
            ref={videoPlayerRef}
          />
        </div>
      </div>
      
      <Avatar
        isVisible={true}
        position="bottom-left" //
        bodyAnimation={bodyAnimation} //
        faceAnimation={faceAnimation} //
        modelPath="/models/male_avatar_num1.glb" //
      />
    </>
  );
}
