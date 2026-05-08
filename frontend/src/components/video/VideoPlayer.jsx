// frontend/src/components/video/VideoPlayer.jsx

import useVideoController from "../../hooks/video/useVideoController"
import { convertTimeToString } from "../../utils/formatTime";
import { FaPlay, FaPause, FaCompress } from "react-icons/fa";
import "./style/videoPlayer.css"
import { useEffect } from "react";

const getFormatedTime = (timeInSeconds) => {
  const str = convertTimeToString(timeInSeconds);
  return str.slice(3);
};

export default function VideoPlayer({
    videoURL,
    setCurrentTime=undefined,
    shouldPause=false,
    onPlayStateChange=undefined,
}) {
    const { register, videoState, controller } = useVideoController();
    const safeDuration =
        Number.isFinite(videoState.duration) && videoState.duration > 0
            ? videoState.duration
            : 0;
    const safeCurrentTime =
        Number.isFinite(videoState.currentTime) && videoState.currentTime >= 0
            ? videoState.currentTime
            : 0;

    useEffect(()=>{
        if(setCurrentTime) setCurrentTime(videoState.currentTime);
    }, [videoState.currentTime, setCurrentTime])

    // Notify parent of play/pause changes
    useEffect(() => {
        if(onPlayStateChange) onPlayStateChange(videoState.isPlaying);
    }, [videoState.isPlaying, onPlayStateChange])

    useEffect(() => {
        if (shouldPause && videoState.isPlaying) controller.pause();
    }, [shouldPause, videoState.isPlaying, controller])

    if(!videoURL){
        return(
            <div>
                No Video Found
            </div>
        )
    }

    return (
        <div className='video-container'>
            <video
                className="video-player"
                src={videoURL}
                preload="metadata"
                {...register("video")}
                />

                <div className="video-controls" dir="ltr">
                    <div className="play-btn-container" {...register("play")}>
                        {videoState.isPlaying ? (
                            <FaPause color="#fff" className="icon-size"/>
                        ) : (
                            <FaPlay  color="#fff" className="icon-size"/>
                        )}
                    </div>
                
                    <div className="progress-container">
                        <progress
                            value={safeCurrentTime}
                            max={safeDuration}
                            className="video-progress"
                        ></progress>
                        <input
                            value={safeCurrentTime}
                            max={safeDuration}
                            type="range"
                            className="video-range"
                            {...register("timeSlider")}
                        />
                    </div>

                    <div className="time-display">
                        <span className="time-current">
                            {getFormatedTime(videoState.currentTime)}
                        </span>
                        <span className="time-separator">/</span>
                        <span className="time-duration">
                            {getFormatedTime(videoState.duration)}
                        </span>
                    </div>

                    <div className="fullscreen-btn-container" {...register("fullscreen")}>
                        <FaCompress width={24} height={24} color="#fff" />
                    </div>
            </div>
        </div>
    );
}
