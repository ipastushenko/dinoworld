/**
 * The fires of the world and the one warm light of the nearest one.
 *
 * On "Beautiful" there is always exactly one point light for all the fires: a light that came
 * and went with each fire would make three.js rebuild every shader. The light moves to the
 * nearest burning fire and only its strength changes (0 when no fire is near).
 */

export interface FireSpot {
  x: number;
  y: number;
  z: number;
  /** How big the fire is (1 = the camp fire). */
  size: number;
}

const fires = new Set<FireSpot>();

export function addFire(f: FireSpot) {
  fires.add(f);
  return () => {
    fires.delete(f);
  };
}

/** The burning fire nearest to a point, and how far it is. */
export function nearestFire(x: number, z: number): { fire: FireSpot; d: number } | null {
  let best: FireSpot | null = null;
  let bd = Infinity;
  for (const f of fires) {
    const d = Math.hypot(f.x - x, f.z - z);
    if (d < bd) {
      bd = d;
      best = f;
    }
  }
  return best ? { fire: best, d: bd } : null;
}

export const fireCount = () => fires.size;

/** A flicker that never repeats exactly: three waves of different speeds. */
export const flicker = (t: number, seed = 0) =>
  0.78 +
  Math.sin(t * 7.3 + seed) * 0.09 +
  Math.sin(t * 13.1 + seed * 2.1) * 0.07 +
  Math.sin(t * 23.7 + seed * 3.7) * 0.05;
