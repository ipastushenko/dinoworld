/**
 * The switches of the measuring bench (tests and the dev build only): each turns one thing
 * of the drawing off or down, to see what it costs. An empty object in a normal game.
 */
import { useSyncExternalStore } from 'react';

import { debugApi } from '@/hooks/debugApi';

/** Groups of the scene that can be hidden by name (`gfx-<name>`). */
export type GfxGroup =
  | 'ground'
  | 'trees'
  | 'buildings'
  | 'near'
  | 'water'
  | 'grass'
  | 'flora'
  | 'dinos'
  | 'wildlife'
  | 'places'
  | 'farm'
  | 'rain'
  | 'air'
  | 'sky';

export interface GfxOverride {
  dpr?: number;
  /** Bloom and tone mapping (the whole post-processing). */
  effects?: boolean;
  /** Samples of multisampling in the post-processing target. */
  msaa?: 0 | 2 | 4;
  bloom?: boolean;
  shadows?: boolean;
  shadowSize?: number;
  softShadows?: boolean;
  /** Draw the shadow map only every N frames. */
  shadowEvery?: number;
  /** How far chunks are shown (metres), and how much farther in the air. */
  view?: number;
  flyFactor?: number;
  fog?: number;
  grass?: boolean;
  shafts?: boolean;
  rain?: number;
  hide?: GfxGroup[];
}

let current: GfxOverride = {};
const listeners = new Set<() => void>();

export function setGfx(next: GfxOverride) {
  current = next;
  for (const f of listeners) f();
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};

/** The switches now (an empty object in a normal game). */
export const useGfx = (): GfxOverride => useSyncExternalStore(subscribe, () => current);

debugApi.setGfx = setGfx;
