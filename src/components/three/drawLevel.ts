/** The graphics level the world is drawn at now: set by the world, read by its parts. */
import { useSyncExternalStore } from 'react';

import type { Quality } from '@/game/quality';

let level: Quality = 'high';
const listeners = new Set<() => void>();

export function setDrawLevel(q: Quality) {
  if (q === level) return;
  level = q;
  for (const f of listeners) f();
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};

export const useDrawLevel = (): Quality => useSyncExternalStore(subscribe, () => level);
