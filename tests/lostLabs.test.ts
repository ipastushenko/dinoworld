import { describe, expect, it } from 'vitest';

import { gameReducer, newGame } from '@/game/game';
import { openedCount, openedFlask } from '@/game/lostLabs';
import { createRng } from '@/game/rng';
import { decodeSave, encodeSave } from '@/game/save';
import { actionFor } from '@/game/simActions';
import { SPECIES } from '@/game/species';
import type { GameState } from '@/game/types';
import { NO_GEAR } from '@/game/world3d/hunt';
import { flaskKinds } from '@/game/world3d/labs';
import { createSim, stepSim, NO_INPUT } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const flask = { id: 'lab:100,200/f', biome: 'forest' as const, puzzle: 'wires' as const };

describe('flasks of lost labs', () => {
  it('E at a flask opens a hard puzzle in the field', () => {
    const state = gameReducer(newGame(5), { type: 'openFlask', flask });
    expect(state.field?.goal).toEqual({ kind: 'flask', id: flask.id, biome: 'forest' });
    expect(state.field?.puzzle.board.kind).toBe('wires');
    expect(state.message?.key).toBe('msg.flask.found');
  });

  it('solved, it wakes a rare baby: on the farm and in the Dinopedia, once', () => {
    const before = newGame(5);
    const opened = openedFlask(before, flask.id, 'forest', createRng(9));
    const baby = opened.dinos.at(-1);
    expect(baby).toBeDefined();
    if (!baby) return;
    expect(SPECIES[baby.species].rare).toBe(true);
    expect(baby.meals).toBe(0);
    expect(opened.dinopedia[baby.species]).toContain(baby.color);
    expect(opened.flasks[flask.id]).toBe(true);
    expect(openedCount(opened)).toBe(1);
    expect(openedFlask(opened, flask.id, 'forest', createRng(9))).toBe(opened);
    // A used flask only says so.
    const again = gameReducer(opened, { type: 'openFlask', flask });
    expect(again.field).toBeNull();
    expect(again.message?.key).toBe('msg.flask.empty');
  });

  it('prefers a kind the Dinopedia does not have yet', () => {
    let state: GameState = newGame(5);
    const seen = new Set<string>();
    const kinds = flaskKinds('jungle');
    expect(kinds.length).toBeGreaterThan(0);
    for (let i = 0; i < kinds.length; i++) {
      state = openedFlask(state, `lab:${i}/f`, 'jungle', createRng(i + 1));
      const s = state.dinos.at(-1)?.species ?? '';
      expect(seen.has(s)).toBe(false);
      seen.add(s);
    }
  });

  it('the hero at a flask in the world sends the action; an opened one is not offered', () => {
    const world = createWorld(7919);
    const lab = world.labs()[0];
    expect(lab).toBeDefined();
    if (!lab) return;
    const chunk = world.chunk(Math.floor(lab.x / 64), Math.floor(lab.z / 64));
    const spot = chunk.flasks[0];
    expect(spot).toBeDefined();
    if (!spot) return;
    const sim = createSim(world);
    const at = { ...sim, hero: { ...sim.hero, x: spot.x - 1, z: spot.z } };
    const { events } = stepSim(world, at, { ...NO_INPUT, interact: true }, 0.016, createRng(1));
    const actions = events.map((e) => actionFor(e));
    expect(actions).toContainEqual({
      type: 'openFlask',
      flask: { id: spot.id, biome: spot.biome, puzzle: spot.puzzle },
    });
    const done = stepSim(world, at, { ...NO_INPUT, interact: true }, 0.016, createRng(1), {
      ...NO_GEAR,
      labs: { [spot.id]: true },
    });
    expect(done.events.some((e) => e.type === 'flask')).toBe(false);
  });

  it('old saves get no opened flasks', () => {
    const game = newGame(3);
    const old: Partial<GameState> = { ...game };
    delete old.flasks;
    const sim = createSim(createWorld(3));
    const back = decodeSave(encodeSave(old as GameState, sim, 1));
    expect(back?.game.flasks).toEqual({});
  });
});
