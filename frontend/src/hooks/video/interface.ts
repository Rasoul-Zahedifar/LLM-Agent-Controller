// frontend/src/hooks/video/interface.ts

export type RegisterValues = "play" | "fullscreen" | "video" | "timeSlider";

export interface VideoState {
  isPlaying: boolean;
  duration: number;
  currentTime: number;
  isFullscreen: boolean;
}

export interface ControllerType {
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  goTo: (seconds: number) => void;
  toggleFullscreen: () => void;
}