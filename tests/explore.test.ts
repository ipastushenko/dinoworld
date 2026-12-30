import { describe, expect, it } from 'vitest';

import {
  EXPLORE_HALF,
  exploredBlocks,
  exploredReach,
  exploredShare,
  isExplored,
  MAX_MARKS,
  noneExplored,
  reveal,
} from '@/game/explore';
import { gameReducer, newGame } from '@/game/game';
import { decodeSave, encodeSave } from '@/game/save';
import type { GameState } from '@/game/types';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const forest = (): GameState => ({ ...newGame(7), screen: 'forest' });

describe('the big map', () => {
  it('lifts the fog around the hero and keeps it lifted', () => {
    const none = noneExplored();
    expect(isExplored(none, 0, 0)).toBe(false);
    const one = reveal(none, {}, 100, -200).home;
    expect(isExplored(one, 100, -200)).toBe(true);
    expect(isExplored(one, 140, -200)).toBe(true);
    expect(isExplored(one, 400, -200)).toBe(false);
    expect(reveal(one, {}, 100, -200).home).toBe(one);
    expect(exploredShare(one)).toBeGreaterThan(0);
  });

  it('has no end: far away the fog lifts in a block of its own, home stays the same', () => {
    const none = noneExplored();
    const x = EXPLORE_HALF * 3 + 100;
    const far = reveal(none, {}, x, -EXPLORE_HALF * 5 + 300);
    expect(far.home).toBe(none);
    expect(Object.keys(far.far)).toEqual(['2,-2']);
    expect(isExplored(none, x, -EXPLORE_HALF * 5 + 300, far.far)).toBe(true);
    expect(isExplored(none, x + 400, -EXPLORE_HALF * 5 + 300, far.far)).toBe(false);
    expect(exploredBlocks(none, far.far)).toEqual(['2,-2']);
    expect(exploredReach(none, far.far)).toBeGreaterThan(EXPLORE_HALF * 4.8);
    // On the border of two blocks both get their part.
    const edge = reveal(none, {}, EXPLORE_HALF, 0);
    expect(isExplored(edge.home, EXPLORE_HALF - 30, 0, edge.far)).toBe(true);
    expect(isExplored(edge.home, EXPLORE_HALF + 30, 0, edge.far)).toBe(true);
    expect(Object.keys(edge.far)).toEqual(['1,0']);
  });

  it('remembers ruins and pages seen on the way, once', () => {
    let s = gameReducer(forest(), {
      type: 'explore',
      at: { x: 10, z: 10 },
      seen: [{ id: 'r1', kind: 'ruin', x: 20.4, z: 30.6 }],
    });
    expect(s.mapSeen.r1).toEqual({ kind: 'ruin', x: 20, z: 31 });
    expect(isExplored(s.explored, 10, 10)).toBe(true);
    const same = gameReducer(s, {
      type: 'explore',
      at: { x: 10, z: 10 },
      seen: [{ id: 'r1', kind: 'ruin', x: 20, z: 31 }],
    });
    expect(same).toBe(s);
    s = gameReducer(s, {
      type: 'explore',
      at: { x: 10, z: 10 },
      seen: [{ id: 'p', kind: 'page', x: 1, z: 2 }],
    });
    expect(Object.keys(s.mapSeen)).toEqual(['r1', 'p']);
  });

  it('puts own marks, up to twelve, and takes them away', () => {
    let s = forest();
    for (let i = 0; i < MAX_MARKS + 2; i++)
      s = gameReducer(s, { type: 'addMark', at: { x: i * 10, z: 0 }, icon: '⭐' });
    expect(s.marks).toHaveLength(MAX_MARKS);
    expect(s.message?.key).toBe('msg.mark.full');
    const first = s.marks[0];
    if (!first) throw new Error('no mark');
    s = gameReducer(s, { type: 'removeMark', id: first.id });
    expect(s.marks).toHaveLength(MAX_MARKS - 1);
  });

  it('old saves start with the fog everywhere and no marks', () => {
    const sim = createSim(createWorld(3));
    const old = JSON.parse(encodeSave(newGame(3), sim, 0)) as { game: Record<string, unknown> };
    delete old.game.explored;
    delete old.game.exploredFar;
    delete old.game.mapSeen;
    delete old.game.marks;
    const back = decodeSave(JSON.stringify(old));
    expect(back?.game.explored).toBe(noneExplored());
    expect(back?.game.exploredFar).toEqual({});
    expect(back?.game.mapSeen).toEqual({});
    expect(back?.game.marks).toEqual([]);
  });
});
