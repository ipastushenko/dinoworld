import { describe, expect, it } from 'vitest';

import { buildDino, lookOf, paletteFor } from '@/components/three/dinoShapes';
import { farmStats, refreshFarm, tickFarm } from '@/game/farm/farm';
import { hasRole, isStar, rolesOf } from '@/game/farm/jobs';
import { gameReducer } from '@/game/game';
import { CROSS_COINS, crossProblem, gluedName, kindKey, LAB_COLORS } from '@/game/lab';
import { isDnaSolved, newDna, pressDna, DNA_CHECK, type DnaPuzzle } from '@/game/puzzles/dna';
import { createRng } from '@/game/rng';
import { decodeSave, encodeSave } from '@/game/save';
import type { Dino, GameState, Species } from '@/game/types';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';
import { msg } from '@/i18n/msg';

import { openForest } from './helpers';
import { ru } from './text';

/** A farm with a lab, rich, in town, with these kinds in the Dinopedia. */
function withLab(...found: Species[]): GameState {
  let state = openForest({ coins: 900, planks: 900, metal: 900 });
  state = { ...state, farm: { ...state.farm, stars: 3 } };
  state = gameReducer(state, { type: 'build', kind: 'lab', i: 2, j: 2, rot: 0 });
  expect(state.farm.buildings.some((b) => b.kind === 'lab')).toBe(true);
  const dinopedia = Object.fromEntries(found.map((s) => [s, ['normal']]));
  return { ...state, dinopedia, screen: 'city', cityTab: 'lab' };
}

/** Fills the ladder with the right partners (the test knows the secret) and checks. */
function solve(state: GameState): GameState {
  let next = state;
  const board = () => next.lab.study?.puzzle.board as DnaPuzzle;
  board().top.forEach((top, i) => {
    while (board().bottom[i] !== board().partner[top]) {
      next = gameReducer(next, { type: 'labMove', index: i });
    }
  });
  return gameReducer(next, { type: 'labMove', index: DNA_CHECK });
}

const study = (state: GameState, species: Species) =>
  solve(gameReducer(state, { type: 'labStudy', species }));

describe('DNA ladder', () => {
  it('pairs every symbol with exactly one other; checks mark each rung', () => {
    const p = newDna(6, 4, createRng(5));
    for (let s = 0; s < 4; s++) {
      const partner = p.partner[s] ?? -1;
      expect(partner).not.toBe(s);
      expect(p.partner[partner]).toBe(s);
    }
    expect(new Set(p.top).size).toBe(4);
    // A check needs a full ladder.
    expect(pressDna(p, DNA_CHECK)).toBeNull();
    let board = p;
    for (let i = 0; i < 6; i++) board = pressDna(board, i)?.puzzle ?? board;
    const checked = pressDna(board, DNA_CHECK);
    expect(checked?.check).toBe(true);
    const marks = checked?.puzzle.marks ?? [];
    marks.forEach((m, i) => {
      expect(m).toBe(board.bottom[i] === p.partner[p.top[i] ?? 0]);
    });
    expect(isDnaSolved(checked?.puzzle ?? p)).toBe(marks.every(Boolean));
  });
});

describe('the lab', () => {
  it('studies only kinds from the Dinopedia, with a DNA puzzle', () => {
    let state = withLab('longneck', 'stegosaurus');
    expect(gameReducer(state, { type: 'labStudy', species: 'trex' }).lab.study).toBeNull();
    state = study(state, 'longneck');
    expect(state.lab.studied).toEqual(['longneck']);
    expect(state.message?.key).toBe('msg.lab.studied');
    // Rare kinds have a longer ladder.
    state = gameReducer(withLab('spino'), { type: 'labStudy', species: 'spino' });
    expect((state.lab.study?.puzzle.board as DnaPuzzle).top).toHaveLength(8);
  });

  it('crosses two studied kinds into an egg of a new kind with its own name', () => {
    let state = withLab('stegosaurus', 'paraso', 'plesio');
    state = study(study(study(state, 'stegosaurus'), 'paraso'), 'plesio');
    expect(crossProblem(state, 'stegosaurus', 'stegosaurus')).toBe('same');
    expect(crossProblem(state, 'stegosaurus', 'plesio')).toBe('water');
    expect(crossProblem({ ...state, coins: 3 }, 'stegosaurus', 'paraso')).toBe('coins');
    const coins = state.coins;
    state = gameReducer(state, {
      type: 'labCross',
      body: 'stegosaurus',
      parts: 'paraso',
      name: 'Трубозавр',
    });
    expect(state.coins).toBe(coins - CROSS_COINS);
    expect(state.lab.hybrids).toEqual([
      expect.objectContaining({ name: 'Трубозавр', body: 'stegosaurus', parts: 'paraso' }),
    ]);
    const egg = state.eggs.at(-1);
    expect(egg?.species).toBe('stegosaurus');
    expect(egg?.hybrid?.parts).toBe('paraso');
    expect(['normal', ...LAB_COLORS]).toContain(egg?.color);
    // The same cross again: one more egg of the same kind, no new discovery.
    state = gameReducer(state, {
      type: 'labCross',
      body: 'stegosaurus',
      parts: 'paraso',
      name: 'X',
    });
    expect(state.lab.hybrids).toHaveLength(1);
    expect(state.message?.key).toBe('msg.lab.again');
  });

  it('says the jobs and halves of a new kind in words', () => {
    expect(ru(msg('ui.lab.jobs', { a: 'guard', b: 'music' }))).toBe(
      'Он будет делать обе работы: 🛡️ сторож и 🎺 музыкант.',
    );
    expect(ru(msg('ui.pedia.hybrid', { body: 'stegosaurus', parts: 'paraso' }))).toContain(
      'Стегозавр',
    );
  });

  it('glues names: half of one and half of the other', () => {
    expect(gluedName('Стегозавр', 'Паразауролоф')).toBe('Стегоуролоф');
    expect(gluedName('Trex', 'Raptor')).toBe('Trtor');
  });

  it('a lab kind does both jobs, is a farm star and counts as its own kind', () => {
    const tag = { id: 77, parts: 'paraso' as const };
    const hybrid: Dino = {
      id: 9,
      species: 'stegosaurus',
      meals: 3,
      color: 'rainbow',
      pen: null,
      fullness: 1,
      work: 0,
      made: 0,
      hybrid: tag,
    };
    expect(rolesOf(hybrid)).toEqual(['guard', 'music']);
    expect(hasRole(hybrid, 'music')).toBe(true);
    expect(isStar(hybrid)).toBe(true);
    expect(kindKey(hybrid)).not.toBe(kindKey({ species: 'stegosaurus' }));
    let state = gameReducer(openForest({ coins: 900, planks: 900, metal: 900 }), {
      type: 'build',
      kind: 'penPlants',
      i: 2,
      j: 2,
      rot: 0,
    });
    state = refreshFarm({
      ...state,
      dinos: [hybrid, { ...hybrid, id: 10, hybrid: undefined }],
      lab: {
        ...state.lab,
        hybrids: [{ id: 77, name: 'Трубозавр', body: 'stegosaurus', parts: 'paraso' }],
      },
    } as GameState);
    expect(farmStats(state).species).toBe(2);
    // Babies of two lab parents are the same new kind.
    const pair = refreshFarm({
      ...state,
      dinos: [hybrid, { ...hybrid, id: 11 }],
    });
    let later = pair;
    for (let t = 0; t < 400; t += 5) later = tickFarm(later, 5, createRng(t));
    const born = later.eggs.find((e) => e.hybrid);
    if (born) expect(born.hybrid?.parts).toBe('paraso');
  });

  it('has a model: the body of one kind with the head and crest of the other', () => {
    const look = lookOf('stegosaurus', 'paraso');
    expect(look.stance).toBe('quad');
    expect(look.features).toContain('tubeCrest');
    expect(look.features).not.toContain('plates');
    for (const color of LAB_COLORS) {
      const model = buildDino(look, paletteFor(look, color), color);
      expect(model.body.getAttribute('position').count).toBeGreaterThan(100);
    }
  });

  it('old saves get an empty lab; the lab is saved', () => {
    const sim = createSim(createWorld(3));
    const game = withLab('longneck');
    const old: Partial<GameState> = { ...game };
    delete old.lab;
    const back = decodeSave(encodeSave(old as GameState, sim, 1));
    expect(back?.game.lab).toEqual({ studied: [], study: null, hybrids: [] });
    const studied = study(game, 'longneck');
    expect(decodeSave(encodeSave(studied, sim, 1))?.game.lab.studied).toEqual(['longneck']);
  });
});

describe('the DNA solver of the robot', () => {
  it('works the ladder out by checking, like a child', async () => {
    const { solution } = await import('../e2e/solvers');
    const { newDna, pressDna, isDnaSolved, DNA_CHECK } = await import('@/game/puzzles/dna');
    const { createRng } = await import('@/game/rng');
    for (let seed = 1; seed < 30; seed++) {
      let p = newDna(8, 6, createRng(seed));
      const moves = solution(p as never);
      for (const m of moves) p = pressDna(p, m)?.puzzle ?? p;
      expect(isDnaSolved(p)).toBe(true);
      expect(moves.filter((m) => m === DNA_CHECK).length).toBeGreaterThan(1);
    }
  });
});
