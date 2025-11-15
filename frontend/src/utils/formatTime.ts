// frontend/src/utils/formatTime.ts

interface convertOutput {
  hours: number;
  minutes: number;
  seconds: number;
}

export function convertSeconds(timeInSeconds: number): convertOutput {
  const hours = Math.floor(timeInSeconds / 3600);
  const minutes = Math.floor((timeInSeconds % 3600) / 60);
  const seconds = Math.floor((timeInSeconds % 3600) % 60);

  return {
    hours,
    minutes,
    seconds,
  };
}

export function convertTimeToString(
  timeInSeconds: number,
  format?: "NO_HOUR",
): string {
  const { hours, minutes, seconds } = convertSeconds(timeInSeconds);
  const hoursStr = ("0" + hours.toString()).slice(-2);
  const minutesStr = ("0" + minutes.toString()).slice(-2);
  const secondsStr = ("0" + seconds.toString()).slice(-2);

  switch (format) {
    case "NO_HOUR":
      return `${minutesStr}:${secondsStr}`;
    default:
      return `${hoursStr}:${minutesStr}:${secondsStr}`;
  }
}