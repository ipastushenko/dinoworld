import { useCallback, useEffect, useRef, useState } from 'react';

import { gameReducer, mountOf, newGame, type GameAction } from '@/game/game';
import { HALLS } from '@/game/museum';
import { guardedCamps } from '@/game/poachers';
import { rescueFromOldLand, rescueHero } from '@/game/rescue';
import { clearSave, loadSave, writeSave } from '@/game/save';
import { EVERY_SPECIES } from '@/game/species';
import type { GameState } from '@/game/types';
import type { Gear } from '@/game/world3d/hunt';
import type { SimState } from '@/game/world3d/sim';
import { debugApi } from '@/hooks/debugApi';
import { useGameLog } from '@/hooks/useGameLog';

const SAVE_EVERY_MS = 5000;

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

/** In development `?seed=123` starts a new game in a chosen world (for tests). */
function firstSeed(): number {
  // `?seed=` in the dev build and in test builds (VITE_DEBUG_API: the speed bench and the walk
  // measure the same world every time); never on the real site.
  const tests = import.meta.env.DEV || Boolean(import.meta.env.VITE_DEBUG_API);
  if (!tests || typeof window === 'undefined') return randomSeed();
  const seed = Number(new URLSearchParams(window.location.search).get('seed'));
  return Number.isFinite(seed) && seed > 0 ? seed : randomSeed();
}

interface Start {
  game: GameState;
  sim: SimState | null;
}

function startingPoint(): Start {
  const saved = typeof window === 'undefined' ? null : loadSave(window.localStorage);
  if (saved) {
    const { game, sim } = saved;
    // A lock solved just before saving would open again, empty: leave it closed.
    const field = game.field?.puzzle.solved ? null : game.field;
    return {
      game: { ...game, screen: 'forest', puzzle: null, field },
      sim: rescueFromOldLand(game, rescueHero(game, sim), saved.land),
    };
  }
  return { game: newGame(firstSeed()), sim: null };
}

/**
 * The game state (React state) plus the live 3D simulation (a ref the 3D loop writes to).
 * Both are saved to localStorage every few seconds and when the page is closed.
 */
export function useDinoGame() {
  const [start] = useState(startingPoint);
  const [state, setState] = useState(start.game);
  const stateRef = useRef(state);
  const simRef = useRef<SimState | null>(start.sim);
  const [initialSim, setInitialSim] = useState<SimState | null>(start.sim);
  const { record, count, getEntries, clear } = useGameLog();

  const dispatch = useCallback(
    (action: GameAction) => {
      const prev = stateRef.current;
      const next = gameReducer(prev, action);
      if (next === prev) return;
      stateRef.current = next;
      setState(next);
      // The log for grown-ups is only kept while developing, not on the public site.
      if (import.meta.env.DEV) record(prev, action, next);
    },
    [record],
  );

  const save = useCallback(() => {
    const sim = simRef.current;
    if (sim) writeSave(window.localStorage, stateRef.current, sim, Date.now());
  }, []);

  useEffect(() => {
    const timer = window.setInterval(save, SAVE_EVERY_MS);
    const onHide = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [save]);

  useEffect(() => {
    debugApi.state = () => stateRef.current;
    debugApi.dispatch = dispatch;
    debugApi.save = save;
    /** Gives coins, materials and so on at once (tests only). */
    // Checks fill the museum: every kind and every hall.
    debugApi.speciesIds = EVERY_SPECIES;
    debugApi.hallIds = HALLS;
    debugApi.give = (patch: Partial<GameState>) => {
      const next = { ...stateRef.current, ...patch };
      stateRef.current = next;
      setState(next);
    };
  }, [dispatch, save]);

  /** What the hero carries right now, for the 3D loop (darts, nets, upgrades). */
  const getGear = useCallback((): Gear => {
    const s = stateRef.current;
    return {
      darts: s.darts,
      nets: s.nets,
      upgrades: s.upgrades,
      mount: mountOf(s),
      poach: { guarded: guardedCamps(s), raid: s.poachers.raid, powered: s.poachers.powered },
      labs: s.flasks,
      diary: s.diary,
      places: s.solvedPlaces,
      digs: s.arch.sites,
      pickaxe: s.pickaxe === true,
    };
  }, []);

  const restart = useCallback(() => {
    clearSave(window.localStorage);
    simRef.current = null;
    setInitialSim(null);
    dispatch({ type: 'restart', seed: randomSeed() });
  }, [dispatch]);

  return {
    state,
    dispatch,
    restart,
    simRef,
    initialSim,
    getGear,
    log: { count, getEntries, clear },
  };
}
