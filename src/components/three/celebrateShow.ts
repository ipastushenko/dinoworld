import type { World } from '@/game/world3d/world';

import { frameState } from './frameState';

/** Seconds the little newcomer stands in front of the hero. */
export const NEW_KIND_SECONDS = 4.5;
/** Seconds of the show over the freed Dark Town before the trophy screen. */
export const FINALE_SECONDS = 9;

export const now = () => performance.now() / 1000;

/**
 * Where the camera is during the finale show: it flies around the Dark Town, looking at its
 * middle. Null when there is no show.
 */
export function showCamera(
  world: World,
): { from: [number, number, number]; at: [number, number, number] } | null {
  const s = frameState.show;
  if (!s) return null;
  const age = now() - s.since;
  if (age > FINALE_SECONDS + 1) return null;
  const dark = world.landmarks.dark;
  const ground = world.height(dark.x, dark.z);
  const a = Math.atan2(dark.gate.x - dark.x, dark.gate.z - dark.z) + age * 0.25 - 0.9;
  const r = 46 - age * 1.5;
  return {
    from: [dark.x + Math.sin(a) * r, ground + 22 - age * 0.8, dark.z + Math.cos(a) * r],
    at: [dark.x, ground + 6, dark.z],
  };
}
