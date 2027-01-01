import { useCallback, useEffect, useRef } from 'react';

import type { SimInput } from '@/game/world3d/sim';

const FORWARD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const RUN = ['ShiftLeft', 'ShiftRight'];
/** Keys that act once per press. */
const ONCE = { KeyE: 'interact', Space: 'fire', KeyF: 'cloud', KeyT: 'trap' } as const;
type OnceKey = keyof typeof ONCE;
const GAME_KEYS = new Set([...FORWARD, ...BACK, ...LEFT, ...RIGHT, ...RUN, ...Object.keys(ONCE)]);
const isOnce = (code: string): code is OnceKey => code in ONCE;

/**
 * The keys held right now, whoever listens: a scene taking over (the museum from the valley,
 * walking in through its door) goes on with the keys already down.
 */
const held = new Set<string>();
let watching = false;
function watchKeys() {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  window.addEventListener('keydown', (e) => held.add(e.code));
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => {
    held.clear();
  });
}

export interface KeyboardInput {
  /** Reads the current input; an E press is reported once. */
  read: () => SimInput;
}

/** Tracks the movement keys by physical position, so it works with any keyboard layout. */
export function useKeyboardInput(enabled: boolean): KeyboardInput {
  const pressed = useRef(new Set<string>());
  const presses = useRef(new Set<OnceKey>());

  useEffect(() => {
    watchKeys();
    const keys = pressed.current;
    if (!enabled) {
      keys.clear();
      return;
    }
    for (const k of held) if (GAME_KEYS.has(k) && !isOnce(k)) keys.add(k);
    const down = (e: KeyboardEvent) => {
      if (!GAME_KEYS.has(e.code)) return;
      e.preventDefault();
      if (isOnce(e.code) && !e.repeat) presses.current.add(e.code);
      keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const blur = () => {
      keys.clear();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      keys.clear();
    };
  }, [enabled]);

  const read = useCallback(() => {
    const keys = pressed.current;
    const any = (codes: string[]) => codes.some((c) => keys.has(c));
    const result: SimInput = {
      forward: (any(FORWARD) ? 1 : 0) - (any(BACK) ? 1 : 0),
      turn: (any(LEFT) ? 1 : 0) - (any(RIGHT) ? 1 : 0),
      run: any(RUN),
      interact: presses.current.has('KeyE'),
      fire: presses.current.has('Space'),
      cloud: presses.current.has('KeyF'),
      trap: presses.current.has('KeyT'),
    };
    presses.current.clear();
    return result;
  }, []);

  return { read };
}
