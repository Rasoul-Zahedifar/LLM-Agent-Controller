// frontend/src/hooks/video/useVideoController.ts

import { ComponentProps, useEffect, useState } from "react";
import { ControllerType, RegisterValues, VideoState } from "./interface";

export default function useVideoController() {
  const [videoElm, setVideoElm] = useState<HTMLVideoElement>();
  const [videoState, setVideoState] = useState<VideoState>({
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    isFullscreen: false,
  });
  const [controller, setController] = useState<ControllerType>({
    play: () => null,
    pause: () => null,
    togglePlay: () => null,
    goTo: () => null,
    toggleFullscreen: () => null,
  });

  useEffect(() => {
    if (videoElm) {
      setController({
        play: () => void videoElm.play(),
        pause: () => videoElm.pause(),
        togglePlay: () => {
          if (videoElm.paused || videoElm.ended) {
            void videoElm.play();
          } else {
            videoElm.pause();
          }
        },
        goTo: (seconds: number) => {
          videoElm.currentTime = seconds;
          setVideoState((prev) => ({
            ...prev,
            currentTime: seconds,
          }));
        },
        toggleFullscreen: () => {
          if (document.fullscreenElement !== null) {
            document
              .exitFullscreen()
              .then(() => {
                setVideoState((prev) => ({
                  ...prev,
                  isFullscreen: false,
                }));
              })
              .catch((e: unknown) => console.log(e));
          } else {
            (videoElm.parentElement as HTMLDivElement)
              .requestFullscreen()
              .then(() => {
                setVideoState((prev) => ({
                  ...prev,
                  isFullscreen: true,
                }));
              })
              .catch((e: unknown) => console.log(e));
          }
        },
      });

      videoElm.addEventListener(
        "play",
        () => {
          setVideoState((prev) => ({
            ...prev,
            isPlaying: true,
          }));
        },
        false,
      );
      videoElm.addEventListener(
        "pause",
        () => {
          setVideoState((prev) => ({
            ...prev,
            isPlaying: false,
          }));
        },
        false,
      );
      videoElm.addEventListener("loadedmetadata", () => {
        setVideoState((prev) => ({
          ...prev,
          duration: videoElm.duration,
        }));
      });
      videoElm.addEventListener("timeupdate", () => {
        setVideoState((prev) => ({
          ...prev,
          duration: videoElm.duration,
          currentTime: Math.round(videoElm.currentTime),
        }));
      });
    }

    () => {
      if (videoElm) {
        videoElm.removeEventListener(
          "play",
          () => {
            setVideoState((prev) => ({
              ...prev,
              isPlaying: true,
            }));
          },
          false,
        );
        videoElm.removeEventListener(
          "pause",
          () => {
            setVideoState((prev) => ({
              ...prev,
              isPlaying: false,
            }));
          },
          false,
        );
        videoElm.removeEventListener("loadedmetadata", () => {
          setVideoState((prev) => ({
            ...prev,
            duration: videoElm.duration,
          }));
        });
        videoElm.removeEventListener("timeupdate", () => {
          setVideoState((prev) => ({
            ...prev,
            duration: videoElm.duration,
            currentTime: Math.round(videoElm.currentTime),
          }));
        });
      }
    };
  }, [videoElm]);

  const register = (type: RegisterValues): ComponentProps<any> => {
    switch (type) {
      case "video":
        return {
          ref: (node) => {
            if (node) {
              setVideoElm(node);
            }
          },
        } as ComponentProps<"video">;
      case "play":
        return {
          onClick: (e) => {
            controller.togglePlay();
            e.preventDefault();
            e.stopPropagation();
          },
        } as ComponentProps<"button">;
      case "timeSlider":
        return {
          onChange: (e) => {
            controller.goTo(parseInt(e.target.value));
          },
        } as ComponentProps<"input">;
      case "fullscreen":
        return {
          onClick: (e) => {
            controller.toggleFullscreen();
            e.preventDefault();
            e.stopPropagation();
          },
        } as ComponentProps<"button">;
      default:
        return {};
    }
  };

  return {
    register,
    controller,
    videoState,
  };
}
