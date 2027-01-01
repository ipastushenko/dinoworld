import { describe, expect, it } from 'vitest';

import { museumCamera, onFloor, solidsOf, walk, type Walker } from '@/components/three/museumWalk';
import { HALLS } from '@/game/museum';
import { museumPlan, roomToRotunda, WALL, type SpaceId } from '@/game/museumLayout';
import {
  frontMatrix,
  frontToMuseum,
  headingToFront,
  headingToMuseum,
  inVestibule,
  museumDoor,
  museumLift,
  museumSolids,
  museumToFront,
  toLocal,
  toWorld,
} from '@/game/world3d/museumFront';
import { createWorld } from '@/game/world3d/world';

const plan = museumPlan();
const open = [...HALLS];
const ahead = {
  forward: 1,
  turn: 0,
  run: false,
  interact: false,
  fire: false,
  cloud: false,
  trap: false,
};

/** Walks straight ahead for `seconds`. */
function stroll(
  w: Walker,
  seconds: number,
  doors: readonly (typeof HALLS)[number][] = open,
): Walker {
  const solids = solidsOf(plan, true);
  let out = w;
  for (let t = 0; t < seconds; t += 1 / 30) out = walk(out, ahead, 1 / 30, plan, doors, solids);
  return out;
}

describe('walking in the museum', () => {
  it('goes through an open door into its hall, and back out into the rotunda', () => {
    for (const r of plan.rooms) {
      const p = roomToRotunda(r.angle, { x: 0, z: -WALL - 3 });
      const inside = stroll({ space: 'rotunda', ...p, angle: r.angle, stride: 0 }, 2.5);
      expect(inside.space, r.id).toBe(r.id);
      expect(inside.z).toBeGreaterThan(2);
      const back = stroll({ ...inside, angle: inside.angle + Math.PI }, 3);
      expect(back.space, r.id).toBe('rotunda');
    }
  });

  it('stops at the fallen stones of a closed door', () => {
    const r = plan.rooms[0];
    if (!r) throw new Error('no halls');
    const p = roomToRotunda(r.angle, { x: 0, z: -WALL - 3 });
    const w = stroll({ space: 'rotunda', ...p, angle: r.angle, stride: 0 }, 4, ['entrance']);
    expect(w.space).toBe('rotunda');
    expect(Math.hypot(w.x, w.z)).toBeLessThan(plan.rotunda.r);
  });

  it('never leaves the floor, wherever it walks', () => {
    const solids = solidsOf(plan, true);
    let w: Walker = { ...plan.start, space: 'rotunda', stride: 0 };
    const seen = new Set<SpaceId>();
    for (let i = 0; i < 6000; i++) {
      const input = { ...ahead, turn: Math.sin(i * 0.013) * 0.8 + Math.sin(i * 0.0021) * 0.5 };
      w = walk(w, input, 1 / 30, plan, open, solids);
      seen.add(w.space);
      expect(onFloor(plan, open, w.space, w, 0.4), `${w.space} ${w.x} ${w.z}`).toBe(true);
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('the museum front in the valley', () => {
  const world = createWorld(7919);
  const m = world.landmarks.museum;

  it('turns between its own frame and the world both ways', () => {
    const p = { x: m.x + 3, z: m.z - 5 };
    const back = toWorld(m, toLocal(m, p));
    expect(back.x).toBeCloseTo(p.x);
    expect(back.z).toBeCloseTo(p.z);
    // The front looks along `face`.
    const front = toWorld(m, { x: 0, z: 1 });
    expect(front.x - m.x).toBeCloseTo(m.face.x);
    expect(front.z - m.z).toBeCloseTo(m.face.z);
  });

  it('carries the hero up three steps onto the podium', () => {
    const heights = [16, 13.8, 13.05, 12.35, 11].map((z) => museumLift(m, toWorld(m, { x: 0, z })));
    expect(heights[0]).toBe(0);
    expect(heights[1]).toBeGreaterThan(0);
    expect(heights[1]).toBeLessThan(heights[2] ?? 0);
    expect(heights[2]).toBeLessThan(heights[3] ?? 0);
    expect(heights[4]).toBeCloseTo(0.8);
  });

  it('lets the hero walk up to the door, but not into the walls or the columns', () => {
    const { rects, circles } = museumSolids(m);
    const solid = (p: { x: number; z: number }) =>
      rects.some((r) => p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ) ||
      circles.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r);
    const door = museumDoor(m);
    expect(door.x).toBeCloseTo(m.door.x);
    expect(door.z).toBeCloseTo(m.door.z);
    for (const z of [15, 13, 11, 9.5, 8.6]) expect(solid(toWorld(m, { x: 0, z }))).toBe(false);
    // Into the vestibule behind the door, up to its end.
    expect(solid(toWorld(m, { x: 0, z: 6 }))).toBe(false);
    expect(solid(toWorld(m, { x: 0, z: m.d / 2 - 4 - 11 }))).toBe(true);
    expect(solid(toWorld(m, { x: 6, z: 8.2 }))).toBe(true);
    expect(solid(toWorld(m, { x: m.w * 0.45, z: 10 }))).toBe(true);
    const column = -m.w / 2 + 2.5 + ((m.w - 5) * 4) / 7;
    expect(solid(toWorld(m, { x: column, z: m.d / 2 - 1.6 }))).toBe(true);
  });
});

describe('the museum camera', () => {
  it('turned round the hero and tilted, it stays finite, above the floor, in some space', () => {
    const modes = ['normal', 'close', 'high', 'first'] as const;
    let checked = 0;
    const spots: Walker[] = [{ ...plan.start, space: 'rotunda', stride: 0 }];
    for (const r of plan.rooms) {
      spots.push({ space: r.id, x: 0, z: 2, angle: 0, stride: 0 });
      spots.push({ space: r.id, x: 0, z: 9, angle: 2, stride: 0 });
    }
    for (const w of spots)
      for (let yaw = -3; yaw <= 3; yaw += 0.75)
        for (const mode of modes)
          for (const pitch of [-0.4, 0, 0.6, 1.3]) {
            const c = museumCamera(plan, open, w, { mode, zoom: 1.8 }, { yaw, pitch });
            expect([c.x, c.y, c.z, c.at.x, c.at.y, c.at.z].every(Number.isFinite)).toBe(true);
            expect(c.y).toBeGreaterThan(0.4);
            expect(c.y).toBeLessThan(16);
            checked++;
          }
    expect(checked).toBeGreaterThan(500);
  });

  it('looks from behind by default, round the hero when turned, up when tilted', () => {
    const w: Walker = { ...plan.start, space: 'rotunda', stride: 0 };
    const view = { mode: 'normal' as const, zoom: 1 };
    const behind = museumCamera(plan, open, w, view, { yaw: 0, pitch: 0 });
    const turned = museumCamera(plan, open, w, view, { yaw: Math.PI / 2, pitch: 0 });
    const up = museumCamera(plan, open, w, view, { yaw: 0, pitch: 1 });
    expect(Math.hypot(turned.x - behind.x, turned.z - behind.z)).toBeGreaterThan(1);
    expect(up.at.y - up.y).toBeGreaterThan(behind.at.y - behind.y + 2);
    const eyes = museumCamera(plan, open, w, { mode: 'first', zoom: 1 }, { yaw: 0, pitch: 0 });
    expect(eyes.first).toBe(true);
    expect(Math.hypot(eyes.x - w.x, eyes.z - w.z)).toBeLessThan(0.5);
  });
});

describe('the vestibule between the valley and the museum', () => {
  const world = createWorld(101);
  const m = world.landmarks.museum;
  const ground = world.height(m.x, m.z);

  it('lays the valley onto the round hall and back, the matrix too', () => {
    const p = { ...toWorld(m, { x: 1.2, z: 3 }), y: ground + 2.5 };
    const r = frontToMuseum(m, ground, p);
    const back = museumToFront(m, ground, r);
    expect(back.x).toBeCloseTo(p.x);
    expect(back.y).toBeCloseTo(p.y);
    expect(back.z).toBeCloseTo(p.z);
    const k = frontMatrix(m, ground);
    const row = (i: number) =>
      (k[i * 4] ?? 0) * p.x +
      (k[i * 4 + 1] ?? 0) * p.y +
      (k[i * 4 + 2] ?? 0) * p.z +
      (k[i * 4 + 3] ?? 0);
    expect(row(0)).toBeCloseTo(r.x);
    expect(row(1)).toBeCloseTo(r.y);
    expect(row(2)).toBeCloseTo(r.z);
    for (const a of [0, 1, 2.5, -2])
      expect(Math.cos(headingToFront(m, headingToMuseum(m, a)) - a)).toBeCloseTo(1);
  });

  it('the end of the vestibule is the round hall’s way out, walking in is walking in', () => {
    const end = toWorld(m, { x: 0, z: m.d / 2 - 4 - 0.45 - 10 });
    const r = frontToMuseum(m, ground, { ...end, y: ground + 0.8 });
    expect(r.z).toBeCloseTo(-(plan.rotunda.r + WALL));
    expect(r.y).toBeCloseTo(0);
    // Walking in from the door: the heading points into the round hall (+z).
    const inward = Math.atan2(-m.face.x, -m.face.z);
    const h = headingToMuseum(m, inward);
    expect(Math.cos(h)).toBeCloseTo(1);
    expect(inVestibule(m, toWorld(m, { x: 0, z: m.d / 2 - 4 - 3 }))).toBe(true);
    expect(inVestibule(m, toWorld(m, { x: 0, z: m.d / 2 - 4 + 2 }))).toBe(false);
  });

  it('the hero walks from the round hall through the vestibule up to the front door', () => {
    const w = stroll(
      { space: 'rotunda', x: 0, z: -plan.rotunda.r + 2, angle: Math.PI, stride: 0 },
      4,
    );
    expect(w.space).toBe('rotunda');
    expect(w.z).toBeLessThan(-(plan.rotunda.r + WALL + 9));
  });
});
