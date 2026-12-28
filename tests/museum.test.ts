import { describe, expect, it } from 'vitest';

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
import { hallAt, museumPlan } from '@/game/museumLayout';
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

  it('halls do not overlap and every pedestal stands in its own hall', () => {
    for (const [i, a] of plan.halls.entries())
      for (const b of plan.halls.slice(i + 1)) {
        const apart =
          a.rect.maxX <= b.rect.minX ||
          b.rect.maxX <= a.rect.minX ||
          a.rect.maxZ <= b.rect.minZ ||
          b.rect.maxZ <= a.rect.minZ;
        expect(apart, `${a.id} / ${b.id}`).toBe(true);
      }
    for (const h of plan.halls) {
      for (const p of h.pedestals) {
        expect(hallAt(plan, p)?.id).toBe(h.id);
        expect(hallOf(p.species)).toBe(h.id);
      }
      expect(h.pedestals).toHaveLength(kindsIn(h.id).length);
    }
  });

  it('the hero starts, leaves and finds the tools in the open, not in a wall', () => {
    for (const p of [plan.start, plan.exit, plan.tools])
      for (const w of plan.walls)
        expect(p.x > w.minX && p.x < w.maxX && p.z > w.minZ && p.z < w.maxZ).toBe(false);
    expect(hallAt(plan, plan.start)?.id).toBe('entrance');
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
    for (const h of plan.halls)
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
