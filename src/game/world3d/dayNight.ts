/** Length of a whole day in game seconds. */
export const DAY_LENGTH = 600;
/** The game starts in the morning. */
export const START_HOUR = 8;

export interface DayLight {
  /** 0…24 */
  hour: number;
  /** 0 at night … 1 at noon. */
  daylight: number;
  isNight: boolean;
  /** Direction towards the sun (or the moon at night), normalised. */
  sun: [number, number, number];
}

export function hourAt(time: number): number {
  return (START_HOUR + (time / DAY_LENGTH) * 24) % 24;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

export function dayLight(time: number): DayLight {
  const hour = hourAt(time);
  // Sunrise 6, sunset 20 (long days, short nights: it is a game for kids).
  const dayPart = (hour - 6) / 14;
  const isDay = dayPart >= 0 && dayPart <= 1;
  const elevation = isDay ? Math.sin(dayPart * Math.PI) : 0;
  let daylight = isDay ? Math.min(1, smooth(Math.min(1, elevation * 2.2))) : 0;
  daylight = Math.max(0, Math.min(1, daylight));
  const angle = isDay ? dayPart * Math.PI : (((hour + 4) % 24) / 10) * Math.PI;
  const height = isDay ? Math.max(0.08, elevation) : Math.max(0.3, Math.sin(angle));
  const x = Math.cos(angle) * 0.9;
  const len = Math.hypot(x, height, 0.35);
  return {
    hour,
    daylight,
    isNight: daylight < 0.15,
    sun: [x / len, height / len, 0.35 / len],
  };
}

export function clockLabel(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
