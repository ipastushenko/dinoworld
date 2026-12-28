import { describe, expect, it } from 'vitest';

import {
  archFromSkeletons,
  createArch,
  digDone,
  fillDigs,
  leaveDig,
  openDig,
  sitesWanted,
  siteBoard,
  TIER_BAND,
} from '@/game/arch';
import { ALL_BONES, ALL_FINDS, boneOf, bonesLand, findShape, OTHER_FINDS } from '@/game/finds';
import { newGame } from '@/game/game';
import { fieldMove } from '@/game/poachers';
import {
  cellNumber,
  digResult,
  DIG_TIERS,
  isDigOver,
  newDig,
  pressDig,
  toolIndex,
  type DigPuzzle,
  type DigTier,
} from '@/game/puzzles/dig';
import { createRng } from '@/game/rng';
import { decodeSave, encodeSave } from '@/game/save';
import { EVERY_SPECIES } from '@/game/species';
import type { GameState } from '@/game/types';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const world = createWorld(7919);
const spots = world.digSpots();

const press = (p: DigPuzzle, i: number): DigPuzzle => pressDig(p, i) ?? p;
const pick = (p: DigPuzzle, tool: 'shovel' | 'brush' | 'lens') => press(p, toolIndex(p.size, tool));
const findCells = (p: DigPuzzle) => new Set(p.finds.flatMap((f) => f.cells));

/** A digger who knows where the finds are: brush on them, shovel elsewhere. */
function digWell(start: DigPuzzle): DigPuzzle {
  let p = start;
  const under = findCells(p);
  for (let i = 0; i < p.size * p.size && !isDigOver(p); i++) {
    if (under.has(i)) continue;
    p = pick(p, 'shovel');
    while ((p.layers[i] ?? 0) > 0 && !isDigOver(p)) p = press(p, i);
  }
  for (const i of under) {
    p = pick(p, 'brush');
    while ((p.layers[i] ?? 0) > 0 && !isDigOver(p)) p = press(p, i);
  }
  return p;
}

const someDigs = (tier: DigTier) =>
  Array.from({ length: 60 }, (_, k) => {
    const finds = OTHER_FINDS.slice(k % 10, (k % 10) + tier);
    return newDig(finds, tier, createRng(1000 + k));
  });

describe('the dig puzzle', () => {
  it('lays every find whole, apart from the others, in the right size', () => {
    for (const tier of [1, 2, 3] as const)
      for (const p of someDigs(tier)) {
        expect(p.size).toBe(DIG_TIERS[tier].size);
        expect(p.finds).toHaveLength(tier);
        const all = p.finds.flatMap((f) => f.cells);
        expect(new Set(all).size).toBe(all.length);
        for (const f of p.finds) expect(f.cells).toHaveLength(findShape(f.id).length);
        // No rock on a find.
        for (const i of all) expect(p.rock[i]).toBe(false);
        expect(p.rock.filter(Boolean)).toHaveLength(DIG_TIERS[tier].rocks);
      }
  });

  it('gives enough strength for a good digger, but not for brushing everything', () => {
    for (const tier of [1, 2, 3] as const)
      for (const p of someDigs(tier)) {
        const brushAll = p.layers.reduce((n, l, i) => n + (p.rock[i] ? 1 : l), 0);
        expect(p.strength).toBeLessThan(brushAll);
        const done = digWell(p);
        expect(digResult(done).found).toHaveLength(tier);
        expect(digResult(done).broken).toHaveLength(0);
      }
  });

  it('the brush never breaks anything and cannot move a rock', () => {
    const p = someDigs(2)[0] ?? newDig([], 2, createRng(1));
    let q = p;
    for (let i = 0; i < p.size * p.size; i++) q = press(press(press(q, i), i), i);
    expect(q.finds.every((f) => !f.broken)).toBe(true);
    const rock = p.rock.indexOf(true);
    const hit = pressDig(p, rock);
    expect(hit?.last?.what).toBe('hard');
    expect(hit?.layers[rock]).toBe(p.layers[rock]);
    expect(hit?.strength).toBe(p.strength);
  });

  it('the shovel breaks a find it reaches, and only then', () => {
    const p = newDig(['fossil:ammonite'], 1, createRng(5));
    const cell = p.finds[0]?.cells[0] ?? 0;
    // Deep earth: the first stroke does not reach it.
    const deep = { ...p, layers: p.layers.map((l, i) => (i === cell ? 3 : l)) };
    let q = press(pick(deep, 'shovel'), cell);
    expect(q.layers[cell]).toBe(1);
    expect(q.finds[0]?.broken).toBe(false);
    q = press(q, cell);
    expect(q.finds[0]?.broken).toBe(true);
    expect(q.last?.what).toBe('broke');
    expect(isDigOver(q)).toBe(true);
    expect(digResult(q)).toEqual({ found: [], broken: ['fossil:ammonite'], left: [] });
  });

  it('the shovel takes a rock in two strokes, the strong shovel in one', () => {
    const p = someDigs(3)[1] ?? newDig([], 3, createRng(1));
    const rock = p.rock.indexOf(true);
    const once = press(pick(p, 'shovel'), rock);
    expect(once.layers[rock]).toBe(1);
    expect(press(once, rock).layers[rock]).toBe(0);
    const strong = newDig(['fossil:tooth'], 3, createRng(1001), { strongShovel: true });
    const r = strong.rock.indexOf(true);
    expect(press(pick(strong, 'shovel'), r).layers[r]).toBe(0);
  });

  it('an open cell counts the find cells around it', () => {
    const p = newDig(['bone:trex:spine'], 1, createRng(9));
    const open = { ...p, layers: p.layers.map(() => 0) };
    const under = findCells(p);
    for (let i = 0; i < p.size * p.size; i++) {
      if (under.has(i)) {
        expect(cellNumber(open, i)).toBeNull();
        continue;
      }
      const c = i % p.size;
      const r = Math.floor(i / p.size);
      let n = 0;
      for (const j of under) {
        const dc = Math.abs((j % p.size) - c);
        const dr = Math.abs(Math.floor(j / p.size) - r);
        if (dc <= 1 && dr <= 1) n++;
      }
      expect(cellNumber(open, i)).toBe(n);
    }
    expect(cellNumber(p, 0)).toBeNull();
  });

  it('the magnifier looks for free and runs out', () => {
    const p = newDig(['fossil:tooth'], 1, createRng(3), { lens: 1 });
    const q = press(pick(p, 'lens'), 4);
    expect(q.peeked).toEqual([4]);
    expect(q.lens).toBe(0);
    expect(q.strength).toBe(p.strength);
    expect(q.layers).toEqual(p.layers);
    expect(pressDig(q, toolIndex(q.size, 'lens'))).toBeNull();
  });

  it('ends when the strength is gone', () => {
    let p = newDig(['fossil:tooth'], 1, createRng(3));
    p = { ...p, strength: 1 };
    const away = p.layers.findIndex((_, i) => !findCells(p).has(i));
    p = press(p, away);
    expect(isDigOver(p)).toBe(true);
    expect(pressDig(p, away)).toBeNull();
  });
});

describe('the finds', () => {
  it('500 bones of 100 kinds and 28 other finds', () => {
    expect(EVERY_SPECIES).toHaveLength(100);
    expect(ALL_BONES).toHaveLength(500);
    expect(OTHER_FINDS).toHaveLength(28);
    expect(new Set(ALL_FINDS).size).toBe(528);
  });

  it('every kind has a land with dig spots for its bones', () => {
    const lands = new Set(spots.map((s) => s.biome));
    for (const s of EVERY_SPECIES) expect(bonesLand(s).some((b) => lands.has(b))).toBe(true);
  });
});

describe('the dig sites', () => {
  it('spots lie in every land, some at the giant bones', () => {
    const lands = new Set(spots.map((s) => s.biome));
    expect(lands.size).toBeGreaterThanOrEqual(6);
    expect(spots.some((s) => s.bones)).toBe(true);
    for (const [, far] of Object.values(TIER_BAND))
      expect(spots.some((s) => s.d <= far)).toBe(true);
  });

  it('always keeps four sites open, the new one in another land', () => {
    let g: GameState = fillDigs(newGame(42), spots);
    expect(g.arch.sites).toHaveLength(sitesWanted(g.arch));
    expect(g.arch.sites[0]?.tier).toBe(1);
    for (let k = 0; k < 30; k++) {
      const site = g.arch.sites[0];
      if (!site) throw new Error('no site');
      g = digDone(g, site.id, digWell(siteBoard(g.arch, site)));
      expect(g.arch.sites).toHaveLength(3);
      g = fillDigs(g, spots);
      expect(g.arch.sites).toHaveLength(4);
      const fresh = g.arch.sites[3];
      expect(fresh?.biome).not.toBe(site.biome);
      expect(fresh?.spot).not.toBe(site.spot);
    }
    expect(g.arch.digs).toBe(30);
    expect(g.arch.broken).toBe(0);
  });

  it('helps: a good digger finds all 500 bones in under 1000 digs', { timeout: 30_000 }, () => {
    let g: GameState = fillDigs(newGame(7), spots);
    let digs = 0;
    const done = () => ALL_BONES.every((b) => g.arch.found[b]);
    while (!done() && digs < 1000) {
      const site = g.arch.sites[digs % g.arch.sites.length];
      if (!site) break;
      g = fillDigs(digDone(g, site.id, digWell(siteBoard(g.arch, site))), spots);
      digs++;
    }
    const missing = ALL_BONES.filter((b) => !g.arch.found[b]);
    expect(missing.map((b) => `${b} ${bonesLand(boneOf(b)?.species ?? 'trex').join('/')}`)).toEqual(
      [],
    );
  });

  it('opens a dig at a site, and a dig left half done comes back as it was', () => {
    let g: GameState = fillDigs(newGame(42), spots);
    const site = g.arch.sites[0];
    if (!site) throw new Error('no site');
    // The tools wait in the museum: without them nothing opens.
    expect(openDig(g, site.id).field).toBeNull();
    g = openDig({ ...g, arch: { ...g.arch, tools: true } }, site.id);
    expect(g.field?.goal).toEqual({ kind: 'dig', id: site.id });
    const board = g.field?.puzzle.board as DigPuzzle;
    const cell = board.finds[0]?.cells[0] ?? 0;
    const moved = press(pick(board, 'shovel'), cell);
    g = leaveDig({
      ...g,
      field: g.field && { ...g.field, puzzle: { ...g.field.puzzle, board: moved } },
    });
    const again = openDig({ ...g, field: null }, site.id);
    expect(again.field?.puzzle.board).toEqual(moved);
  });
});

describe('a find dug out in the middle of a dig', () => {
  it('goes to the collection at once, named, with the count of finds still hidden', () => {
    let g: GameState = fillDigs(newGame(42), spots);
    const site = g.arch.sites.find((s) => s.finds.length >= 2);
    if (!site) throw new Error('no site with two finds');
    g = openDig({ ...g, arch: { ...g.arch, tools: true } }, site.id);
    const board = () => g.field?.puzzle.board as DigPuzzle;
    const first = board().finds[0];
    if (!first) throw new Error('no find');
    g = fieldMove(g, toolIndex(board().size, 'brush'));
    for (const i of first.cells) while ((board().layers[i] ?? 0) > 0) g = fieldMove(g, i);
    expect(isDigOver(board())).toBe(false);
    expect(g.arch.found[first.id]).toBe(true);
    expect(g.arch.sites.some((s) => s.id === site.id)).toBe(true);
    expect(g.message?.key).toMatch(/^msg\.dig\.out/);
    expect(g.message?.params?.left).toBe(board().finds.length - 1);
    // Walking away keeps it; ending the dig later does not count it twice.
    g = leaveDig(g);
    expect(g.arch.found[first.id]).toBe(true);
    const end = digDone(g, site.id, digWell(board()));
    expect(Object.keys(end.arch.found).filter((f) => f === first.id)).toHaveLength(1);
    expect(end.arch.sites.some((s) => s.id === site.id)).toBe(false);
    expect(end.message?.params?.finds).toBeDefined();
  });
});

describe('old saves', () => {
  it('a save without archaeology gets the skulls of its old skeletons', () => {
    const game = { ...newGame(3), skeletons: { trex: true as const } };
    const old: Partial<GameState> = { ...game };
    delete old.arch;
    const text = encodeSave(old as GameState, createSim(createWorld(3)), 1);
    const back = decodeSave(text);
    expect(back?.game.arch).toEqual(archFromSkeletons({ trex: true }));
    expect(back?.game.arch.found['bone:trex:skull']).toBe(true);
    expect(createArch().sites).toEqual([]);
  });
});
