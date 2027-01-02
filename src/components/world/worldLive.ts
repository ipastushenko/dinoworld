import { blendLook, live, type TimeName } from '@/components/jungle/timeOfDay';

/**
 * The look of the moment (the sky, the light, the water's colours: timeOfDay.live) from the
 * game's clock instead of the showcases' three buttons: day from half past seven, the sunset
 * from five to half past eight, then the night, and the dawn back through the sunset's colours.
 */
const STEPS: readonly [number, TimeName][] = [
  [5, 'night'],
  [6.5, 'sunset'],
  [7.5, 'day'],
  [17, 'day'],
  [19, 'sunset'],
  [20.5, 'night'],
  [29, 'night'],
];

export function setLiveHour(hour: number): void {
  const h = hour < 5 ? hour + 24 : hour;
  for (let i = 0; i + 1 < STEPS.length; i++) {
    const a = STEPS[i];
    const b = STEPS[i + 1];
    if (!a || !b || h < a[0] || h > b[0]) continue;
    blendLook(a[1], b[1], (h - a[0]) / Math.max(1e-3, b[0] - a[0]), live);
    return;
  }
  blendLook('night', 'night', 1, live);
}
