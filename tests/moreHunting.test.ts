import { describe, expect, it } from 'vitest';

import { ITEM } from '@/game/farm/catalog';
import { AUTO_FEED_BELOW, autoFeed, FEEDER_MAX, happiness } from '@/game/farm/farm';
import type { FarmBuilding } from '@/game/farm/layout';
import { gameReducer, newGame } from '@/game/game';
import { fillQuests } from '@/game/quests';
import { createRng } from '@/game/rng';
import { actionFor } from '@/game/simActions';
import { MEALS_TO_GROW, SPECIES } from '@/game/species';
import type { Dino, GameState } from '@/game/types';
import { dist } from '@/game/world3d/geometry';
import { WATER_LEVEL } from '@/game/world3d/noise';
import { createSim, nearestInteraction, NO_INPUT, stepSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

import { chunksAround } from './world3d/helpers';

const at = (id: number, kind: FarmBuilding['kind'], i: number, j: number, stock = 0) =>
  ({ id, kind, i, j, rot: 0, stock, timer: 0 }) as FarmBuilding;

const dino = (pen: number): Dino => ({
  id: 99,
  species: 'longneck',
  color: 'normal',
  meals: MEALS_TO_GROW,
  pen,
  fullness: 1,
  work: 0,
  made: 0,
});

describe('less farm work', () => {
  it('a water pump waters the pens near it, not the far ones', () => {
    const farm = newGame(1).farm;
    const pen = at(1, 'penPlants', 10, 10);
    const near = happiness(dino(1), { ...farm, buildings: [pen, at(2, 'pump', 16, 10)] }, []);
    expect(near.water).toBe(true);
    const far = happiness(dino(1), { ...farm, buildings: [pen, at(2, 'pump', 40, 40)] }, []);
    expect(far.water).toBe(false);
    expect(ITEM.pump.stars).toBe(2);
    expect(ITEM.autoFeeder.stars).toBe(3);
  });

  it('an auto-feeder tops up the feeders of pens near it from the barn', () => {
    const buildings = [
      at(1, 'penPlants', 10, 10, 0),
      at(2, 'penMeat', 10, 17, 1),
      at(3, 'autoFeeder', 16, 12),
      at(4, 'penPlants', 45, 45, 0),
    ];
    const r = autoFeed(buildings, { veg: 30, food: 4 });
    expect(r.buildings[0]?.stock).toBe(FEEDER_MAX);
    expect(r.buildings[1]?.stock).toBe(5);
    expect(r.buildings[3]?.stock).toBe(0);
    expect(r.veg).toBe(30 - FEEDER_MAX);
    expect(r.food).toBe(0);
    // A feeder that still has enough is left alone.
    const full = autoFeed(
      [at(1, 'penPlants', 10, 10, AUTO_FEED_BELOW), at(3, 'autoFeeder', 16, 12)],
      {
        veg: 30,
        food: 0,
      },
    );
    expect(full.veg).toBe(30);
  });
});

describe('more hunting', () => {
  it('catch quests come up more often than any other kind', () => {
    let s: GameState = { ...newGame(5), farm: { ...newGame(5).farm, stars: 2 } };
    const kinds: Record<string, number> = {};
    for (let k = 0; k < 60; k++) {
      s = fillQuests({ ...s, quests: [] }, createRng(k + 1));
      for (const q of s.quests) kinds[q.kind] = (kinds[q.kind] ?? 0) + 1;
    }
    const catchN = kinds.catch ?? 0;
    for (const [kind, n] of Object.entries(kinds))
      if (kind !== 'catch') expect(catchN).toBeGreaterThan(n);
  });

  it(
    'tracks lead to herds on dry land; E tells whose and puts a 🎯 at the herd',
    { timeout: 20_000 },
    () => {
      const world = createWorld(7919);
      const chunks = chunksAround(world, 10);
      const trails = chunks.flatMap((c) => c.trails);
      expect(trails.length).toBeGreaterThan(5);
      const rare = trails.filter((t) => SPECIES[t.species].rare).length;
      expect(rare).toBeGreaterThan(0);
      for (const t of trails) {
        expect(dist(t, t.to)).toBeGreaterThan(25);
        for (const s of t.steps) expect(world.height(s.x, s.z)).toBeGreaterThan(WATER_LEVEL);
        const herd = chunks
          .flatMap((c) => c.dinoSpots)
          .find((d) => d.x === t.to.x && d.z === t.to.z);
        expect(herd?.species).toBe(t.species);
      }
      const trail = trails[0]!;
      let sim = createSim(world);
      sim = { ...sim, hero: { ...sim.hero, x: trail.x + 0.5, z: trail.z } };
      expect(nearestInteraction(world, sim)?.kind).toBe('trail');
      const r = stepSim(world, sim, { ...NO_INPUT, interact: true }, 0.05, createRng(1));
      const event = r.events.find((e) => e.type === 'trail');
      expect(event).toEqual({ type: 'trail', species: trail.species, to: trail.to });
      let s: GameState = { ...newGame(7919), screen: 'forest' };
      s = gameReducer(s, actionFor(event!));
      expect(s.track).toEqual({ species: trail.species, ...trail.to });
      expect(s.message?.key).toBe('msg.trail');
      // Catching one of that kind takes the 🎯 away.
      s = gameReducer(s, { type: 'caught', species: trail.species, color: 'normal', baby: false });
      expect(s.track).toBeNull();
    },
  );
});
