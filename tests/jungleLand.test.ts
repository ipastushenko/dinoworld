import { describe, expect, it } from 'vitest';

import {
  CLEARING,
  heightAt,
  LAND,
  PATH,
  POND,
  RIVER,
  START,
  STREAM,
  VOLCANO,
  WATER_Y,
} from '@/components/jungle/jungleLayout';
import { buildMasks } from '@/components/jungle/maskBuild';
import {
  buildNode,
  nodeIndices,
  NODE_VERTS,
  nodeSize,
  selectNodes,
  type NodeId,
} from '@/components/jungle/terrainBuild';

describe('jungle land', () => {
  it('the quadtree covers the whole land once, fine near the eye', () => {
    const out: NodeId[] = [];
    for (const [x, y, z] of [
      [0, 2, 0],
      [300, 40, -200],
      [-480, 2, 480],
    ] as const) {
      selectNodes(x, y, z, 1, out);
      const area = out.reduce((s, n) => s + nodeSize(n.level) ** 2, 0);
      expect(area).toBe((LAND * 2) ** 2);
      const under = out.find((n) => {
        const s = nodeSize(n.level);
        const x0 = -LAND + n.ix * s;
        const z0 = -LAND + n.iz * s;
        return x >= x0 && x < x0 + s && z >= z0 && z < z0 + s;
      });
      expect(under?.level).toBe(3);
      // Few pieces: every piece is a draw call.
      expect(out.length).toBeLessThan(110);
    }
  });

  it('a land piece is whole: finite numbers, unit normals, indices inside', () => {
    const d = buildNode({ level: 3, ix: 16, iz: 16 });
    expect(d.positions.length).toBe(NODE_VERTS * 3);
    expect(d.positions.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < NODE_VERTS; i++) {
      const l = Math.hypot(d.normals[i * 3]!, d.normals[i * 3 + 1]!, d.normals[i * 3 + 2]!);
      expect(l).toBeCloseTo(1, 4);
    }
    const idx = nodeIndices();
    expect(Math.max(...idx)).toBeLessThan(NODE_VERTS);
  });

  it('the water and the dry places are where the plan says', () => {
    expect(heightAt(POND.x, POND.z)).toBeLessThan(WATER_Y - 1.5);
    expect(heightAt(RIVER.xs[40]!, RIVER.zs[40]!)).toBeLessThan(WATER_Y - 2);
    expect(heightAt(CLEARING.x, CLEARING.z)).toBeGreaterThan(WATER_Y + 0.5);
    expect(heightAt(START.x, START.z)).toBeGreaterThan(WATER_Y + 0.5);
    expect(heightAt(VOLCANO.x + 40, VOLCANO.z)).toBeGreaterThan(70);
    // The whole path is dry.
    for (let i = 0; i < PATH.xs.length; i++) {
      expect(heightAt(PATH.xs[i]!, PATH.zs[i]!)).toBeGreaterThan(WATER_Y + 0.3);
    }
  });
});

describe('jungle maps', () => {
  it('the maps know the water, the path, the clearing and the current', () => {
    const r = { x0: -40, z0: -40, size: 128, res: 128 };
    const m = buildMasks(r);
    const at = (arr: Uint8Array, x: number, z: number, c: number) =>
      arr[(Math.floor(z - r.z0) * r.res + Math.floor(x - r.x0)) * 4 + c]!;
    // The pond is deep in the middle, dry land is not.
    expect(at(m.water, POND.x, POND.z, 0)).toBeGreaterThan(80);
    expect(at(m.water, CLEARING.x, CLEARING.z, 0)).toBe(0);
    // The path is on the path; the clearing has no jungle floor.
    expect(at(m.ground, PATH.xs[30]!, PATH.zs[30]!, 0)).toBeGreaterThan(200);
    expect(at(m.ground, CLEARING.x, CLEARING.z, 3)).toBeLessThan(10);
    // The stream flows: its current is not zero.
    const sx = STREAM.xs[STREAM.xs.length - 8]!;
    const sz = STREAM.zs[STREAM.zs.length - 8]!;
    const fx = at(m.water, sx, sz, 1) - 128;
    const fz = at(m.water, sx, sz, 2) - 128;
    expect(Math.hypot(fx, fz)).toBeGreaterThan(60);
  });
});
