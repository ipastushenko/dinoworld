import { useEffect, useRef } from 'react';

import { pageWaits } from '@/game/diary';
import { isExplored, REVEAL, type MapSeen } from '@/game/explore';
import type { GameAction } from '@/game/game';
import type { GameState } from '@/game/types';
import { dist } from '@/game/world3d/geometry';
import { portalKey } from '@/game/world3d/portals';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

/** Ruins and diary pages are noticed this close. */
const NOTICE = 50;
const PORTAL_NOTICE = 120;

/**
 * Once a second while walking in the forest: the fog of the big map lifts around the hero,
 * and old ruins and diary pages nearby go on the map.
 */
export function useExplore(
  enabled: boolean,
  world: World,
  simRef: { current: SimState | null },
  state: GameState,
  dispatch: (action: GameAction) => void,
) {
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      const sim = simRef.current;
      if (!sim) return;
      const s = stateRef.current;
      const hero = sim.hero;
      const seen: (MapSeen & { id: string })[] = [];
      for (const chunk of world.chunksNear(hero, NOTICE)) {
        for (const b of chunk.buildings)
          if (b.kind !== 'lab' && dist(b, hero) < NOTICE && !(b.id in s.mapSeen))
            seen.push({ id: b.id, kind: 'ruin', x: b.x, z: b.z });
        for (const p of chunk.pages)
          if (dist(p, hero) < NOTICE && !(p.id in s.mapSeen) && pageWaits(s.diary, p.id))
            seen.push({ id: p.id, kind: 'page', x: p.x, z: p.z });
      }
      // A portal arch stands tall: it is noticed from farther.
      for (const a of world.portals.near(hero.x, hero.z, PORTAL_NOTICE)) {
        const id = portalKey(a.id);
        if (!a.first && !(id in s.mapSeen)) seen.push({ id, kind: 'portal', x: a.x, z: a.z });
      }
      // Only when something new is seen: most seconds nothing changes.
      const around = [0, Math.PI / 2, Math.PI, -Math.PI / 2].some(
        (a) =>
          !isExplored(
            s.explored,
            hero.x + Math.sin(a) * REVEAL * 0.8,
            hero.z + Math.cos(a) * REVEAL * 0.8,
            s.exploredFar,
          ),
      );
      if (seen.length > 0 || around || !isExplored(s.explored, hero.x, hero.z, s.exploredFar))
        dispatch({ type: 'explore', at: { x: hero.x, z: hero.z }, seen });
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [enabled, world, simRef, dispatch]);
}
