import { useEffect, useState } from 'react';

import { getLearned, KEY_ACTION, noteAction, onLearned, type Learned } from '@/game/learn';

/**
 * The buttons the player knows (their hints leave the help line), and H to show every hint
 * again. Keys count only while `active` (walking in the world, not typing in a menu).
 */
export function useLearned(active: boolean): { learned: Learned; showAll: boolean } {
  const [learned, setLearned] = useState(getLearned);
  const [showAll, setShowAll] = useState(false);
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
        setShowAll((v) => !v);
        return;
      }
      const action = KEY_ACTION[e.code];
      if (action) noteAction(action);
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [active]);
  return { learned, showAll };
}
