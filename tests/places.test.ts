import { describe, expect, it } from 'vitest';

import { gameReducer, newGame, type GameAction } from '@/game/game';
import { puzzleMove, type ActivePuzzle } from '@/game/puzzles';
import { newBones, pressBones } from '@/game/puzzles/bones';
import { newOddEgg, pressOddEgg } from '@/game/puzzles/oddEgg';
import { newRiddle, pressRiddle } from '@/game/puzzles/riddle';
import { CONSTELLATIONS, newStars, STAR_SPECIES } from '@/game/puzzles/stars';
import { createRng } from '@/game/rng';
import { decodeSave, encodeSave } from '@/game/save';
import { actionFor } from '@/game/simActions';
import type { GameState } from '@/game/types';
import { DAY_LENGTH } from '@/game/world3d/dayNight';
import { placeKey } from '@/game/world3d/mystery';
import { createSim, nearestInteraction, NO_INPUT, stepSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

import { solution } from '../e2e/solvers';

const active = (board: ActivePuzzle['board']): ActivePuzzle => ({
  difficulty: 'easy',
  board,
  moves: 0,
  solved: false,
});

/** Presses the solver's answer (round by round for the odd egg). */
function solve(p: ActivePuzzle): ActivePuzzle {
  for (let round = 0; round < 6 && !p.solved; round++)
    for (const i of solution(p.board as never)) p = puzzleMove(p, i);
  return p;
}

const run = (s: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, s);

/** Solves the field puzzle that is open now. */
function solveField(s: GameState): GameState {
  for (let round = 0; round < 6 && s.field && !s.field.puzzle.solved; round++)
    for (const i of solution(s.field.puzzle.board as never))
      s = gameReducer(s, { type: 'fieldMove', index: i });
  return s;
}

describe('the puzzles of the mystery places', () => {
  it('riddle: a wrong pick is crossed out, the right one solves it', () => {
    const p = newRiddle('stegosaurus', ['trex', 'longneck', 'stegosaurus', 'raptor'], createRng(3));
    expect(p.options).toHaveLength(3);
    expect(p.options).toContain('stegosaurus');
    const wrong = p.options.findIndex((s) => s !== 'stegosaurus');
    const after = pressRiddle(p, wrong)!;
    expect(after.wrong).toEqual([wrong]);
    expect(pressRiddle(after, wrong)).toBeNull();
    expect(pressRiddle(after, p.options.indexOf('stegosaurus'))?.right).toBe(true);
  });

  it('stars: every constellation can be drawn, stray stars draw nothing', () => {
    for (const species of STAR_SPECIES) {
      const p = active(newStars(species, 3, createRng(7)));
      expect(p.board.kind === 'stars' && p.board.stars.length).toBe(
        (CONSTELLATIONS[species]?.points.length ?? 0) + 3,
      );
      expect(solve(p).solved).toBe(true);
    }
  });

  it('bones: four presses turn a piece round; straight pieces make the skeleton', () => {
    const p = newBones('trex', 3, createRng(5));
    expect(p.turns.filter((t) => t !== 0).length).toBeGreaterThanOrEqual(5);
    let q = p;
    for (let k = 0; k < 4; k++) q = pressBones(q, 0)!;
    expect(q.turns).toEqual(p.turns);
    expect(solve(active(p)).solved).toBe(true);
  });

  it('odd egg: three rounds, more eggs each time; a wrong egg is crossed out', () => {
    const p = newOddEgg(42);
    expect(p.eggs).toHaveLength(4);
    const odd = p.eggs[p.odd]!;
    const others = p.eggs.filter((_, i) => i !== p.odd);
    expect(others.every((e) => JSON.stringify(e) === JSON.stringify(others[0]))).toBe(true);
    expect(JSON.stringify(odd)).not.toBe(JSON.stringify(others[0]));
    const wrong = pressOddEgg(p, (p.odd + 1) % 4)!;
    expect(wrong.wrong).toHaveLength(1);
    const next = pressOddEgg(p, p.odd)!;
    expect(next.round).toBe(1);
    expect(next.eggs).toHaveLength(5);
    expect(solve(active(p)).solved).toBe(true);
  });
});

describe('the mystery places in the game', () => {
  const visit = (id: string, kind: 'stones' | 'bones' | 'camp' | 'nest', night = false) =>
    ({ type: 'visitPlace', place: { id, kind, night } }) as const;

  it('the stones: a riddle by day (🎯 to its home), the stars at night (a rare egg)', () => {
    let s = run(newGame(7919), visit('1,1', 'stones'));
    expect(s.field?.puzzle.board.kind).toBe('riddle');
    const board = s.field?.puzzle.board;
    const answer = board?.kind === 'riddle' ? board.answer : null;
    expect(answer).not.toBeNull();
    const coins = s.coins;
    s = solveField(s);
    expect(s.coins).toBeGreaterThan(coins);
    expect(s.hint).toBe(answer);
    expect(s.message?.key).toBe('msg.solved.riddle');
    expect(s.solvedPlaces[placeKey('1,1', 'stones', false)]).toBe(true);
    s = run(s, { type: 'closeField' }, visit('1,1', 'stones'));
    expect(s.field).toBeNull();
    expect(s.message?.key).toBe('msg.solved.night');
    const eggs = s.eggs.length;
    s = solveField(run(s, visit('1,1', 'stones', true)));
    expect(s.message?.key).toBe('msg.solved.stars');
    expect(s.eggs.length).toBe(eggs + 1);
    s = run(s, { type: 'closeField' }, visit('1,1', 'stones', true));
    expect(s.message?.key).toBe('msg.solved.done');
  });

  it('the bones: a skeleton for the Dinopedia, coins and metal', () => {
    let s = run(newGame(7919), visit('5,5', 'bones'));
    const metal = s.metal;
    s = solveField(s);
    expect(s.metal).toBe(metal + 2);
    expect(Object.keys(s.skeletons)).toHaveLength(1);
    expect(s.message?.key).toBe('msg.solved.bones');
  });

  it('the nests: an egg for the odd one out', () => {
    let s = run(newGame(7919), visit('9,9', 'nest'));
    expect(s.field?.puzzle.board.kind).toBe('oddEgg');
    const eggs = s.eggs.length;
    s = solveField(s);
    expect(s.eggs.length).toBe(eggs + 1);
  });

  it('the camp: its stash once', () => {
    const start = newGame(7919);
    const s = run(start, visit('3,3', 'camp'));
    expect(s.field).toBeNull();
    expect(s.metal - start.metal).toBeGreaterThanOrEqual(2);
    expect(s.metal - start.metal).toBeLessThanOrEqual(4);
    expect(s.planks).toBe(start.planks + 3);
    const again = run(s, visit('3,3', 'camp'));
    expect(again.metal).toBe(s.metal);
    expect(again.message?.key).toBe('msg.solved.done');
  });

  it('survives saving; an old save gets no places, no skeletons and no hint', () => {
    const sim = createSim(createWorld(7919));
    const s = solveField(run(newGame(7919), visit('5,5', 'bones')));
    const loaded = decodeSave(encodeSave(s, sim, 0));
    expect(loaded?.game.solvedPlaces).toEqual(s.solvedPlaces);
    expect(loaded?.game.skeletons).toEqual(s.skeletons);
    const old = JSON.parse(encodeSave(newGame(3), sim, 0)) as { game: Record<string, unknown> };
    delete old.game.solvedPlaces;
    delete old.game.skeletons;
    delete old.game.hint;
    const back = decodeSave(JSON.stringify(old));
    expect(back?.game.solvedPlaces).toEqual({});
    expect(back?.game.skeletons).toEqual({});
    expect(back?.game.hint).toBeNull();
  });

  it('is offered with E in the world (the stones by day and at night), not when done', () => {
    const world = createWorld(7919);
    // A place with no diary page lying right next to it (a page would be offered first).
    const alone = world
      .mysteries()
      .filter((m) =>
        world
          .chunksNear(m, 8)
          .every((c) => c.pages.every((p) => Math.hypot(p.x - m.x, p.z - m.z) > 8)),
      );
    const site = alone.find((m) => m.kind === 'stones') ?? alone[0]!;
    let sim = createSim(world);
    sim = { ...sim, hero: { ...sim.hero, x: site.x + 1, z: site.z + 1 } };
    expect(nearestInteraction(world, sim)).toEqual({
      kind: 'place',
      id: site.id,
      place: site.kind,
    });
    const r = stepSim(world, sim, { ...NO_INPUT, interact: true }, 0.05, createRng(1));
    const event = r.events.find((e) => e.type === 'place');
    expect(event).toEqual({ type: 'place', id: site.id, kind: site.kind, night: false });
    const done = { [placeKey(site.id, site.kind, false)]: true as const };
    if (site.kind === 'stones') {
      // The riddle is done but the stars wait: by day the stones still say so.
      expect(nearestInteraction(world, sim, undefined, {}, {}, done)?.kind).toBe('place');
      const night = { ...sim, time: DAY_LENGTH * (16 / 24) };
      const both = { ...done, [placeKey(site.id, 'stones', true)]: true as const };
      expect(nearestInteraction(world, night, undefined, {}, {}, both)?.kind).not.toBe('place');
    } else {
      expect(nearestInteraction(world, sim, undefined, {}, {}, done)?.kind).not.toBe('place');
    }
    expect(actionFor(event!)).toEqual({
      type: 'visitPlace',
      place: { id: site.id, kind: site.kind, night: false },
    });
  });
});
