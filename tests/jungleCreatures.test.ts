import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { CAPACITY, Footprints, LIFT } from '@/components/jungle/creatures/footprints';
import { BODIES } from '@/components/jungle/creatures/species';

import { bodyChecks, hills } from './creatureChecks';

bodyChecks('jungle creatures', Object.keys(BODIES), true);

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
