import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { makeBones } from '@/components/jungle/creatures/creatureAsset';
import {
  packCreature,
  unpackCreature,
  type BakedMesh,
} from '@/components/jungle/creatures/creatureFile';
import { CAPACITY, Footprints, LIFT } from '@/components/jungle/creatures/footprints';
import { idleCommand, Rig } from '@/components/jungle/creatures/motion';
import { bakeHash, SPECIES, SPECIES_IDS } from '@/components/jungle/creatures/species';

const FS = 'node:fs';
const fs = (await import(/* @vite-ignore */ FS)) as {
  readFileSync: (path: string) => Uint8Array;
};
const read = (id: string): ArrayBuffer => {
  const b = fs.readFileSync(`src/assets/creatures/${id}.bin`);
  return new Uint8Array(b).buffer;
};

/** Every edge is shared by exactly two triangles, running opposite ways (closed, outward). */
function closedProblems(m: BakedMesh): number {
  const directed = new Map<string, number>();
  for (let t = 0; t < m.index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = m.index[t + e] ?? 0;
      const b = m.index[t + ((e + 1) % 3)] ?? 0;
      const k = `${a},${b}`;
      directed.set(k, (directed.get(k) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const [k, n] of directed) {
    const [a, b] = k.split(',');
    if (n !== 1 || directed.get(`${b},${a}`) !== 1) bad++;
  }
  return bad;
}

function volume(m: BakedMesh): number {
  let v = 0;
  const P = (i: number, k: number) => m.positions[i * 3 + k] ?? 0;
  for (let t = 0; t < m.index.length; t += 3) {
    const a = m.index[t] ?? 0;
    const b = m.index[t + 1] ?? 0;
    const c = m.index[t + 2] ?? 0;
    v +=
      (P(a, 0) * (P(b, 1) * P(c, 2) - P(b, 2) * P(c, 1)) -
        P(a, 1) * (P(b, 0) * P(c, 2) - P(b, 2) * P(c, 0)) +
        P(a, 2) * (P(b, 0) * P(c, 1) - P(b, 1) * P(c, 0))) /
      6;
  }
  return v;
}

describe('jungle creatures: baked bodies', () => {
  for (const id of SPECIES_IDS) {
    const d = SPECIES[id];
    const buf = read(id);
    const c = unpackCreature(buf);

    it(`${id}: the file is fresh and reads exactly`, () => {
      expect(c.hash, 'shape changed: run node scripts/bake-creatures.mjs').toBe(bakeHash(d));
      expect(c.joints).toBe(d.joints.length);
      expect(new Uint8Array(packCreature(c))).toEqual(new Uint8Array(buf));
    });

    for (const [name, m, max] of [
      ['near', c.near, 80000],
      ['far', c.far, 20000],
    ] as const) {
      it(`${id} ${name}: closed, outward, no NaN, triangles in limits`, () => {
        const tris = m.index.length / 3;
        console.log(id, name, 'tris', tris, 'bad edges', closedProblems(m));
        expect(tris).toBeGreaterThan(1000);
        expect(tris).toBeLessThan(max);
        expect(m.positions.every(Number.isFinite)).toBe(true);
        expect(closedProblems(m)).toBe(0);
        expect(volume(m)).toBeGreaterThan(0);
      });
    }

    it(`${id}: bone weights sum to 1 and name real bones`, () => {
      for (const m of [c.near, c.far, c.ivory]) {
        const n = m.positions.length / 3;
        for (let i = 0; i < n; i++) {
          let s = 0;
          for (let k = 0; k < 4; k++) {
            s += m.skinWeight[i * 4 + k] ?? 0;
            if ((m.skinWeight[i * 4 + k] ?? 0) > 0) {
              expect(m.skinIndex[i * 4 + k] ?? 0).toBeLessThan(d.joints.length);
            }
          }
          expect(s).toBe(255);
        }
      }
    });
  }
});

const hills = (x: number, z: number) => 0.4 * Math.sin(x * 0.2) + 0.3 * Math.cos(z * 0.27);

describe('jungle creatures: footprints', () => {
  it('the ring buffer never grows, and prints lie on the ground', () => {
    const f = new Footprints(hills, () => 0);
    const matrices = f.mesh.instanceMatrix.array;
    const prints = f.mesh.geometry.getAttribute('aPrint').array;
    const spots: [number, number][] = [];
    for (let i = 0; i < 1000; i++) {
      const x = Math.sin(i * 1.7) * 40;
      const z = Math.cos(i * 0.9) * 40;
      f.add('trex', x, z, i, 0.85, i % 2 ? 1 : -1, i);
      spots[i % CAPACITY] = [x, z];
    }
    expect(f.mesh.instanceMatrix.array).toBe(matrices);
    expect(f.mesh.geometry.getAttribute('aPrint').array).toBe(prints);
    expect(f.mesh.count).toBe(CAPACITY);
    expect(f.made).toBe(1000);
    const p = new Vector3();
    spots.forEach(([x, z], i) => {
      f.positionOf(i, p);
      expect(p.x).toBeCloseTo(x, 4);
      expect(p.z).toBeCloseTo(z, 4);
      expect(p.y).toBeCloseTo(hills(x, z) + LIFT, 4);
    });
  });
});

describe('jungle creatures: motion', () => {
  for (const id of SPECIES_IDS) {
    it(`${id}: walks on hills, steps with every foot, no NaN`, () => {
      const d = SPECIES[id];
      const bones = makeBones(d);
      const rig = new Rig(d, bones, 0, 0, 0, hills);
      const cmd = {
        ...idleCommand(),
        speed: d.gait.speed,
        turn: 0.1,
        jaw: 0.5,
        look: new Vector3(5, 3, 5),
      };
      const steps = new Map<string, number>();
      let onGround = 0;
      const walkForce: number[] = [];
      for (let t = 0; t < 12; t += 1 / 60) {
        rig.update(1 / 60, cmd, hills, (e) => {
          steps.set(e.leg.foot, (steps.get(e.leg.foot) ?? 0) + 1);
          if (t > 3) walkForce.push(e.force);
          expect(Math.abs(e.x) + Math.abs(e.z)).toBeGreaterThan(0);
          onGround++;
        });
      }
      expect(steps.size).toBe(d.gait.legs.length);
      for (const n of steps.values()) expect(n).toBeGreaterThan(3);
      expect(onGround).toBeGreaterThan(d.gait.legs.length * 3);
      // It went somewhere, and every bone is a real rotation.
      expect(Math.hypot(rig.x, rig.z)).toBeGreaterThan(d.gait.speed * 5);
      for (const b of bones) {
        const q = b.quaternion;
        expect(Number.isFinite(q.x + q.y + q.z + q.w)).toBe(true);
        expect(Math.hypot(q.x, q.y, q.z, q.w)).toBeCloseTo(1, 3);
      }
      // Walking, the feet come down hard (dust, mud); the steps of coming to a stop do not.
      const median = (v: number[]) => [...v].sort((p, q) => p - q)[Math.floor(v.length / 2)] ?? 0;
      expect(median(walkForce)).toBeGreaterThan(0.6);
      const stopForce: number[] = [];
      // Standing still, the feet settle and stop.
      for (let t = 0; t < 6; t += 1 / 60) {
        rig.update(1 / 60, idleCommand(), hills, (e) => {
          if (t > 1) stopForce.push(e.force);
        });
      }
      for (const f of stopForce) expect(f).toBeLessThan(0.4);
      const before = rig.phase;
      for (let t = 0; t < 1; t += 1 / 60) rig.update(1 / 60, idleCommand(), hills);
      expect(rig.phase).toBe(before);
    });
  }
});
