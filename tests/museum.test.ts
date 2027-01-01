import { describe, expect, it } from 'vitest';

import { onFloor, pushOut, solidsOf } from '@/components/three/museumWalk';
import { skeletonOf, skeletonSize } from '@/components/three/skeletonShapes';
import { createArch, type Arch } from '@/game/arch';
import { shopPrice } from '@/game/city';
import { boneId, BONE_PARTS, OTHER_FINDS } from '@/game/finds';
import { gameReducer, newGame } from '@/game/game';
import {
  DINO_HALL,
  DINO_HALLS,
  HALL_COST,
  HALL_REWARD,
  HALLS,
  hallComplete,
  hallOf,
  kindsIn,
  LENS_SKELETONS,
  placeBone,
  repairHall,
  showcaseOf,
  type HallId,
} from '@/game/museum';
import { hallAt, inArea, museumPlan, PASSAGE, type Pedestal } from '@/game/museumLayout';
import { decodeSave, encodeSave } from '@/game/save';
import { EVERY_SPECIES, SPECIES } from '@/game/species';
import type { GameState, Species } from '@/game/types';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';
import { DICTS } from '@/i18n';

const rich = (): GameState => ({ ...newGame(5), coins: 999, planks: 999, metal: 999 });

/** Every bone of these kinds found and put on its skeleton. */
function whole(g: GameState, kinds: readonly Species[]): GameState {
  let s: GameState = g;
  for (const k of kinds)
    for (const p of BONE_PARTS) {
      const id = boneId(k, p);
      s = { ...s, arch: { ...s.arch, found: { ...s.arch.found, [id]: true } } };
      s = placeBone(s, id);
    }
  return s;
}

describe('the museum halls', () => {
  it('every kind has exactly one hall and no hall is empty', () => {
    for (const s of EVERY_SPECIES) {
      const homes = HALLS.filter((h) => kindsIn(h).includes(s));
      expect(homes, s).toHaveLength(1);
    }
    for (const h of HALLS) {
      if (h === 'entrance') continue;
      expect(kindsIn(h).length + showcaseOf(h).length, h).toBeGreaterThan(0);
    }
  });

  it('the dinosaur halls list only dinosaurs, each once', () => {
    const listed = DINO_HALLS.flatMap((h) => DINO_HALL[h]);
    expect(new Set(listed).size).toBe(listed.length);
    for (const s of listed) expect(SPECIES[s].kin).toBe('dino');
    const dinos = EVERY_SPECIES.filter((s) => SPECIES[s].kin === 'dino');
    for (const s of dinos) expect(DINO_HALLS as readonly HallId[]).toContain(hallOf(s));
  });

  it('a repair takes its price, and with too little nothing is taken', () => {
    const g = rich();
    const done = repairHall(g, 'predators');
    const c = HALL_COST.predators;
    expect(done.arch.museum.open).toContain('predators');
    expect([done.coins, done.planks, done.metal]).toEqual([
      999 - c.coins,
      999 - c.planks,
      999 - c.metal,
    ]);
    expect(repairHall(done, 'predators')).toBe(done);
    const poor = { ...g, coins: c.coins - 1 };
    const none = repairHall(poor, 'predators');
    expect(none.arch.museum.open).not.toContain('predators');
    expect(none.coins).toBe(poor.coins);
  });

  it('the magnifier comes with the third whole skeleton', () => {
    const kinds = EVERY_SPECIES.slice(0, LENS_SKELETONS);
    const two = whole(rich(), kinds.slice(0, -1));
    expect(two.arch.lens).toBe(0);
    expect(whole(two, kinds.slice(-1)).arch.lens).toBe(1);
  });

  it('a whole and repaired hall gives its reward once', () => {
    const hatHall = (Object.keys(HALL_REWARD) as Exclude<HallId, 'entrance'>[]).find(
      (h) => HALL_REWARD[h] === 'hat',
    );
    if (!hatHall) throw new Error('no hat hall');
    let g = whole(rich(), kindsIn(hatHall));
    expect(hallComplete(g.arch, hatHall)).toBe(true);
    expect(g.outfit.owned).not.toContain('hat:digger');
    g = repairHall(g, hatHall);
    expect(g.arch.museum.rewarded).toContain(hatHall);
    expect(g.outfit.owned).toContain('hat:digger');
    expect(g.outfit.hat).toBe('digger');
    // Earned, never bought.
    const shop = gameReducer(rich(), { type: 'wear', part: 'hat', id: 'digger' });
    expect(shop.outfit.owned).not.toContain('hat:digger');
    const again = repairHall(g, hatHall);
    expect(again.outfit.owned.filter((o) => o === 'hat:digger')).toHaveLength(1);
  });

  it('the tools are taken once, and only then the shop sells better ones', () => {
    const g = { ...rich(), screen: 'city' as const };
    expect(shopPrice(g, 'wideBrush', 1)).toBeNull();
    const t = gameReducer(g, { type: 'takeTools' });
    expect(t.arch.tools).toBe(true);
    expect(shopPrice(t, 'wideBrush', 1)).not.toBeNull();
    const bought = gameReducer(t, { type: 'buy', item: 'wideBrush' });
    expect(bought.arch.wideBrush).toBe(true);
    expect(shopPrice(bought, 'wideBrush', 1)).toBeNull();
  });

  it('walking in and out is remembered', () => {
    const g = gameReducer(rich(), { type: 'enterMuseum' });
    expect(g.arch.museum.inside).toBe(true);
    expect(gameReducer(g, { type: 'leaveMuseum' }).arch.museum.inside).toBe(false);
  });
});

describe('the museum building', () => {
  const plan = museumPlan(skeletonSize);
  /** A pedestal's four corners (its length along (cos a, -sin a)). */
  const corners = (p: Pedestal) => {
    const c = Math.cos(p.angle);
    const n = Math.sin(p.angle);
    return [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].map(([u = 0, v = 0]) => ({
      x: p.x + (u * p.len * c) / 2 + (v * p.wide * n) / 2,
      z: p.z - (u * p.len * n) / 2 + (v * p.wide * c) / 2,
    }));
  };
  /** Two turned rectangles overlap (the separating axes of both). */
  const overlap = (a: Pedestal, b: Pedestal) => {
    const ca = corners(a);
    const cb = corners(b);
    for (const ang of [a.angle, b.angle])
      for (const [ax, az] of [
        [Math.cos(ang), -Math.sin(ang)],
        [Math.sin(ang), Math.cos(ang)],
      ] as const) {
        const pa = ca.map((q) => q.x * ax + q.z * az);
        const pb = cb.map((q) => q.x * ax + q.z * az);
        if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
      }
    return true;
  };

  it('has a round hall with a door for the way out and for each of the ten halls', () => {
    expect(plan.rooms.map((r) => r.id).sort()).toEqual(
      HALLS.filter((h) => h !== 'entrance').sort(),
    );
    expect(plan.rotunda.doors).toHaveLength(11);
    expect(plan.rotunda.doors.filter((d) => d.to === 'exit')).toHaveLength(1);
    for (const r of plan.rooms)
      expect(plan.rotunda.doors.find((d) => d.to === r.id)?.angle).toBe(r.angle);
  });

  it('every kind stands on one pedestal, inside its own hall, the pedestals apart', () => {
    for (const r of plan.rooms) {
      expect(r.pedestals).toHaveLength(kindsIn(r.id).length);
      for (const p of r.pedestals) {
        expect(hallOf(p.species)).toBe(r.id);
        for (const q of corners(p))
          expect(inArea(r.floor, q, -0.4), `${r.id} ${p.species}`).toBe(true);
      }
      for (const [i, a] of r.pedestals.entries())
        for (const b of r.pedestals.slice(i + 1))
          expect(overlap(a, b), `${r.id}: ${a.species} / ${b.species}`).toBe(false);
    }
  });

  it('keeps the way in from the doorway free', () => {
    const open = [...HALLS];
    const solids = solidsOf(plan, true);
    for (const r of plan.rooms) {
      const inside = solids[r.id];
      for (let z = 0.5; z <= PASSAGE + 1.5; z += 0.5) {
        const p = { x: 0, z };
        expect(onFloor(plan, open, r.id, p, 0.45), `${r.id} ${z}`).toBe(true);
        expect(pushOut(p, inside), `${r.id} ${z}`).toEqual(p);
      }
    }
  });

  it('the hero starts, leaves and finds the tools on the rotunda floor', () => {
    for (const p of [plan.start, plan.tools])
      expect(Math.hypot(p.x, p.z)).toBeLessThan(plan.rotunda.r);
    // The way out is at the front door, at the end of the vestibule.
    expect(onFloor(plan, [], 'rotunda', plan.exit, 0.45)).toBe(true);
    expect(plan.exit.z).toBeLessThan(-plan.rotunda.r - 9);
    expect(hallAt({ space: 'rotunda' })).toBe('entrance');
  });

  it('stands away from roads and the farm, on flat ground, in every world', () => {
    for (const seed of [7, 42, 101, 2024, 7919]) {
      const w = createWorld(seed);
      const m = w.landmarks.museum;
      const corners = [
        [m.rect.minX, m.rect.minZ],
        [m.rect.maxX, m.rect.minZ],
        [m.rect.minX, m.rect.maxZ],
        [m.rect.maxX, m.rect.maxZ],
      ] as const;
      for (const [x, z] of corners)
        expect(w.roadDistance({ x, z }), `seed ${seed}`).toBeGreaterThan(15);
      const hs = corners.map(([x, z]) => w.height(x, z));
      expect(Math.max(...hs) - Math.min(...hs), `seed ${seed}`).toBeLessThan(1);
      const farm = w.landmarks.farm;
      expect(Math.hypot(m.x - farm.x, m.z - farm.z)).toBeGreaterThan(40);
      expect(Math.hypot(m.x, m.z)).toBeLessThan(260);
    }
  });
});

describe('old saves and the museum', () => {
  it('a save from before the museum gets its closed halls and keeps its finds', () => {
    const g = newGame(3);
    const oldArch: Partial<Arch> = {
      ...createArch(),
      tools: true,
      found: { 'bone:trex:skull': true as const },
    };
    delete oldArch.museum;
    delete oldArch.goldBrush;
    const old = { ...g, arch: oldArch } as unknown as GameState;
    const back = decodeSave(encodeSave(old, createSim(createWorld(3)), 1));
    expect(back?.game.arch.museum.open).toEqual(['entrance']);
    expect(back?.game.arch.goldBrush).toBe(false);
    expect(back?.game.arch.tools).toBe(true);
    expect(back?.game.arch.found['bone:trex:skull']).toBe(true);
  });
});

describe('the skeletons', () => {
  it('every kind has five finite bones that fit on its pedestal', { timeout: 20_000 }, () => {
    const plan = museumPlan(skeletonSize);
    for (const h of plan.rooms)
      for (const p of h.pedestals) {
        const s = skeletonOf(p.species);
        let verts = 0;
        for (const part of BONE_PARTS) {
          const pos = s.geometry[part].getAttribute('position');
          expect(pos.count, `${p.species} ${part}`).toBeGreaterThan(0);
          expect(Array.from(pos.array).every(Number.isFinite), `${p.species} ${part}`).toBe(true);
          verts += pos.count;
          expect(s.side[part].length, `${p.species} ${part} side view`).toBeGreaterThan(0);
        }
        // One skeleton stays a modest draw (a hall merges about twenty of them).
        expect(verts, p.species).toBeLessThan(40_000);
        const size = skeletonSize(p.species);
        expect(size.len, p.species).toBeLessThan(p.len);
        expect(size.wide, p.species).toBeLessThan(p.wide);
      }
  });
});

describe('the finds’ texts', () => {
  it('every find has a story and every kind a skeleton fact, in every language', () => {
    for (const lang of Object.keys(DICTS) as (keyof typeof DICTS)[]) {
      const text = DICTS[lang].text as Record<string, string | undefined>;
      for (const id of OTHER_FINDS) {
        const story = text[`find.${id.replace(':', '.')}.story`];
        expect(story?.length, `${lang} ${id}`).toBeGreaterThan(40);
      }
      for (const s of EVERY_SPECIES)
        expect(text[`skeleton.fact.${s}`]?.length, `${lang} ${s}`).toBeGreaterThan(30);
    }
  });
});
