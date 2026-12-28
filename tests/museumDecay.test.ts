import { describe, expect, it } from 'vitest';

import {
  decayGeometry,
  dirtyZones,
  growthGeometry,
  webGeometry,
} from '@/components/three/museumDecay';
import { heightAt, torchesOf } from '@/components/three/museumShapes';
import { museumCamera, solidsOf, walk } from '@/components/three/museumWalk';
import { BONE_PARTS, boneId, type FindId } from '@/game/finds';
import { HALLS } from '@/game/museum';
import { museumPlan } from '@/game/museumLayout';
import { museumDoor, museumLift, museumSolids, toLocal, toWorld } from '@/game/world3d/museumFront';
import { createWorld } from '@/game/world3d/world';

const plan = museumPlan();
const triangles = (g: { getAttribute: (n: string) => { count: number } }) =>
  g.getAttribute('position').count / 3;

describe('the old museum gone wild', () => {
  it('is dirty until repaired: a hall until its repair, the entrance until the first', () => {
    const start = dirtyZones(plan, ['entrance']);
    expect(start.has('entrance')).toBe(true);
    expect(start.has('predators')).toBe(true);
    const one = dirtyZones(plan, ['entrance', 'predators']);
    expect(one.has('entrance')).toBe(false);
    expect(one.has('predators')).toBe(false);
    expect(one.has('sky')).toBe(true);
    expect(dirtyZones(plan, [...HALLS]).size).toBe(0);
  });

  it('a repair takes the dust and the stones away, and many cobwebs', () => {
    const dirty = decayGeometry(plan, dirtyZones(plan, ['entrance']));
    const clean = decayGeometry(plan, dirtyZones(plan, [...HALLS]));
    expect(dirty.stone.length).toBeGreaterThan(0);
    expect(clean.stone.length).toBe(0);
    expect(clean.heaps.length).toBe(0);
    const websDirty = triangles(webGeometry(plan, dirtyZones(plan, ['entrance']), {}));
    const websClean = triangles(webGeometry(plan, dirtyZones(plan, [...HALLS]), {}));
    expect(websClean).toBeGreaterThan(0);
    expect(websDirty).toBeGreaterThan(websClean * 1.2);
  });

  it('every bone put on sweeps one cobweb off its pedestal; a whole skeleton has none', () => {
    const clean = dirtyZones(plan, [...HALLS]);
    const p = plan.halls.flatMap((h) => h.pedestals)[0];
    if (!p) throw new Error('no pedestal');
    const placed: Partial<Record<FindId, true>> = {};
    let before = triangles(webGeometry(plan, clean, placed));
    for (const part of BONE_PARTS) {
      placed[boneId(p.species, part)] = true;
      const now = triangles(webGeometry(plan, clean, placed));
      expect(now).toBe(before - 1);
      before = now;
    }
  });

  it('the vines are plenty but not too heavy, and every number is a number', () => {
    for (const rich of [true, false]) {
      const g = growthGeometry(plan, rich);
      const n = triangles(g);
      expect(n).toBeGreaterThan(20_000);
      expect(n).toBeLessThan(400_000);
      const pos = g.getAttribute('position').array as Float32Array;
      expect(pos.every(Number.isFinite)).toBe(true);
    }
    // Building all the vines takes a few seconds while the other tests run side by side.
  }, 30_000);

  it('has a torch by both sides of every doorway', () => {
    const halls = plan.halls.filter((h) => h.side !== 0).length;
    expect(torchesOf(plan).length).toBe(halls * 4 + 4);
  });

  it('benches and fallen stones are solid: the hero stops in front of them', () => {
    const solids = solidsOf(plan, [], true, decayGeometry(plan, new Set()).heaps);
    let w = { x: 6, z: -14, angle: 0, stride: 0 };
    const ahead = {
      forward: 1,
      turn: 0,
      run: false,
      interact: false,
      fire: false,
      cloud: false,
      trap: false,
    };
    for (let i = 0; i < 60; i++) w = walk(w, ahead, 0.05, solids);
    expect(w.z).toBeLessThan(-11.3);
    w = { x: 0, z: 5, angle: 0, stride: 0 };
    for (let i = 0; i < 60; i++) w = walk(w, ahead, 0.05, solids);
    expect(w.z).toBeLessThan(8.7);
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
    expect(solid(toWorld(m, { x: 0, z: 6 }))).toBe(true);
    expect(solid(toWorld(m, { x: 6, z: 8.2 }))).toBe(true);
    expect(solid(toWorld(m, { x: m.w * 0.45, z: 10 }))).toBe(true);
    const column = -m.w / 2 + 2.5 + ((m.w - 5) * 4) / 7;
    expect(solid(toWorld(m, { x: column, z: m.d / 2 - 1.6 }))).toBe(true);
  });
});

describe('the museum camera', () => {
  const ceiling = (x: number, z: number) => heightAt(plan, x, z);
  const inWall = (x: number, z: number) =>
    plan.walls.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ);

  it('turned round the hero and tilted, it stays out of the walls and under the ceiling', () => {
    const modes = ['normal', 'close', 'high', 'first'] as const;
    let checked = 0;
    for (let x = plan.gallery.minX + 1; x < plan.gallery.maxX; x += 3.1) {
      for (let z = plan.gallery.minZ + 1; z < plan.gallery.maxZ; z += 4.3) {
        for (let yaw = -3; yaw <= 3; yaw += 0.75) {
          for (const mode of modes) {
            for (const pitch of [-0.4, 0, 0.6, 1.3]) {
              const w = { x, z, angle: 0.4, stride: 0 };
              const c = museumCamera(w, { mode, zoom: 1.8 }, { yaw, pitch }, plan.walls, ceiling);
              expect(inWall(c.x, c.z)).toBe(false);
              const roof = ceiling(c.x, c.z) || 4.5;
              expect(c.y).toBeLessThan(roof);
              expect(c.y).toBeGreaterThan(0.4);
              expect([c.x, c.y, c.z, c.at.x, c.at.y, c.at.z].every(Number.isFinite)).toBe(true);
              checked++;
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(500);
  }, 30_000);

  it('looks from behind by default, round the hero when turned, up when tilted', () => {
    const w = { ...plan.start, stride: 0 };
    const view = { mode: 'normal' as const, zoom: 1 };
    const behind = museumCamera(w, view, { yaw: 0, pitch: 0 }, plan.walls, ceiling);
    const turned = museumCamera(w, view, { yaw: Math.PI / 2, pitch: 0 }, plan.walls, ceiling);
    const up = museumCamera(w, view, { yaw: 0, pitch: 1 }, plan.walls, ceiling);
    expect(Math.hypot(turned.x - behind.x, turned.z - behind.z)).toBeGreaterThan(1);
    expect(up.at.y - up.y).toBeGreaterThan(behind.at.y - behind.y + 2);
    const eyes = museumCamera(
      w,
      { mode: 'first', zoom: 1 },
      { yaw: 0, pitch: 0 },
      plan.walls,
      ceiling,
    );
    expect(eyes.first).toBe(true);
    expect(Math.hypot(eyes.x - w.x, eyes.z - w.z)).toBeLessThan(0.5);
  });
});
