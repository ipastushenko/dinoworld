import { useEffect, useState } from 'react';

import { getLearned, KEY_ACTION, noteAction, onLearned, type Learned } from '@/game/learn';

/** The "Buttons" window closes by itself after this long. */
export const HELP_SHOWN_MS = 15_000;

/**
 * The buttons the player knows, and the "Buttons" window: H (or the ❓ on the top board) opens
 * it, H, Escape or a click closes it, and it goes away by itself after a while. Keys count only
 * while `active` (walking in the world, not typing in a menu).
 */
export function useLearned(active: boolean): {
  learned: Learned;
  help: boolean;
  setHelp: (open: boolean | ((open: boolean) => boolean)) => void;
} {
  const [learned, setLearned] = useState(getLearned);
  const [help, setHelp] = useState(false);
  useEffect(
    () =>
      onLearned(() => {
        setLearned(getLearned());
      }),
    [],
  );
  useEffect(() => {
    if (!active) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyH') {
        setHelp((v) => !v);
        return;
      }
      if (e.code === 'Escape') setHelp(false);
      const action = KEY_ACTION[e.code];
      if (action) noteAction(action);
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
      // A window opens on top: the help goes.
      setHelp(false);
    };
  }, [active]);
  useEffect(() => {
    if (!help) return;
    const timer = window.setTimeout(() => {
      setHelp(false);
    }, HELP_SHOWN_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [help]);
  return { learned, help, setHelp };
}
