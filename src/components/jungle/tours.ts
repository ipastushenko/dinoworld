import { PATH, VOLCANO } from './jungleLayout';
import { state } from './jungleState';

/** A planned trip for measuring and pictures: points to go through, with a mode each. */
export interface Stop {
  x: number;
  z: number;
  mode: 'walk' | 'fly';
  flyHeight?: number;
  run?: boolean;
}

function circle(cx: number, cz: number, r: number, n: number, flyHeight: number): Stop[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, mode: 'fly', flyHeight };
  });
}

/** The trips: along the path on foot, and a flight (circles at 18 and 40 m, a dash, landing). */
export const TOURS: Record<string, Stop[]> = {
  walk: Array.from({ length: Math.floor(PATH.xs.length / 4) }, (_, i) => ({
    x: PATH.xs[i * 4] ?? 0,
    z: PATH.zs[i * 4] ?? 0,
    mode: 'walk' as const,
  })),
  fly: [
    ...circle(0, 0, 130, 12, 18),
    ...circle(0, 0, 200, 10, 40),
    { x: VOLCANO.x + 230, z: VOLCANO.z + 230, mode: 'fly', flyHeight: 30, run: true },
    { x: -60, z: -60, mode: 'fly', flyHeight: 18, run: true },
    { x: 0, z: 30, mode: 'walk' },
  ],
};

/** The trip being made, and the point it goes to now. */
export const trip: { stops: Stop[] | null; at: number } = { stops: null, at: 0 };

export function startTour(name: string): boolean {
  const t = TOURS[name];
  if (!t?.length) return false;
  trip.stops = t;
  trip.at = 0;
  const first = t[0];
  if (first) {
    state.view.x = first.x;
    state.view.z = first.z;
  }
  return true;
}
export const stopTour = (): void => {
  trip.stops = null;
};
export const touring = (): boolean => trip.stops !== null;
