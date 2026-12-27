import { describe, expect, it } from 'vitest';

import { bushChoice, regionOf, rockChoice, treeChoice } from '@/components/three/flora/breeds';
import { FAMILIES, floraShape, VARIANT_COUNT } from '@/components/three/flora/catalog';
import { rngFor } from '@/components/three/flora/geo';

/** Most vertices a shape may have (they are drawn in thousands of copies). */
const LIMIT = { tree: 2600, bush: 1400, rock: 900, medium: 1600, small: 500 };

const fingerprint = (family: string, v: number) => {
  const g = floraShape(family, v);
  const box = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox);
  return [
    g.getAttribute('position').count,
    box?.max.y.toFixed(2),
    box?.max.x.toFixed(2),
    box?.min.z.toFixed(2),
  ].join(' ');
};

describe('flora: shapes built from a seed', () => {
  it('there are well over a hundred of them', () => {
    expect(VARIANT_COUNT).toBeGreaterThan(130);
    expect(FAMILIES.length).toBeGreaterThan(30);
  });

  it('the same family and variant always give the same shape', () => {
    for (const fam of FAMILIES) {
      const a = fam.make(rngFor(fam.id, 1), 0);
      const b = fam.make(rngFor(fam.id, 1), 0);
      expect(a.getAttribute('position').array).toEqual(b.getAttribute('position').array);
      expect(a.getAttribute('color').array).toEqual(b.getAttribute('color').array);
    }
  });

  it('every shape stands on the ground, has colours and is not too heavy', () => {
    for (const fam of FAMILIES)
      for (let v = 0; v < fam.variants; v++) {
        const g = floraShape(fam.id, v);
        const n = g.getAttribute('position').count;
        expect(n, `${fam.id}/${v}`).toBeGreaterThan(0);
        expect(n, `${fam.id}/${v}`).toBeLessThanOrEqual(LIMIT[fam.cls]);
        expect(g.getAttribute('color').count).toBe(n);
        g.computeBoundingBox();
        expect(g.boundingBox?.min.y ?? 0, `${fam.id}/${v}`).toBeGreaterThan(-0.6);
        // Trees are tall (a cycad is the shortest).
        if (fam.cls === 'tree') expect(g.boundingBox?.max.y ?? 0).toBeGreaterThan(1.8);
      }
  });

  it('the far shape of a tree is cheaper', () => {
    for (const fam of FAMILIES.filter((f) => f.cls === 'tree'))
      expect(floraShape(fam.id, 0, 1).getAttribute('position').count).toBeLessThan(
        floraShape(fam.id, 0, 0).getAttribute('position').count,
      );
  });

  it('variants of a family really differ', () => {
    for (const fam of FAMILIES) {
      const prints = new Set<string>();
      for (let v = 0; v < fam.variants; v++) prints.add(fingerprint(fam.id, v));
      expect(prints.size, fam.id).toBeGreaterThanOrEqual(Math.ceil(fam.variants * 0.75));
    }
  });
});

describe('flora: local breeds', () => {
  it('neighbouring trees are alike, a region away they are different', () => {
    // In one spot: a couple of shapes for many trees.
    const here = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const c = treeChoice('leafy', 'forest', 100 + i, 120 + (i % 7), (i * 0.618) % 1);
      if (c) here.add(`${c.family}/${c.variant}`);
    }
    expect(here.size).toBeLessThanOrEqual(3);
    expect(here.size).toBeGreaterThanOrEqual(2);
    // Over the world: many families and variants.
    const all = new Set<string>();
    for (let x = -6000; x <= 6000; x += 600)
      for (let z = -6000; z <= 6000; z += 600) {
        const c = treeChoice('leafy', 'forest', x, z, 0.5);
        if (c) all.add(`${c.family}/${c.variant}`);
      }
    expect(all.size).toBeGreaterThan(12);
  });

  it('regions are a few hundred metres wide', () => {
    const [a, b] = regionOf(0, 0);
    let d = 0;
    while (d < 3000 && regionOf(d, 0)[0] === a && regionOf(d, 0)[1] === b) d += 10;
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThan(1000);
  });

  it('each biome gets its own families', () => {
    const fams = (biome: Parameters<typeof bushChoice>[0]) => {
      const out = new Set<string>();
      for (let x = 0; x < 20_000; x += 700) {
        out.add(treeChoice('leafy', biome, x, x * 0.3, 0.5)?.family ?? '-');
        out.add(bushChoice(biome, x, x * 0.3, 0.5).family);
        out.add(rockChoice(biome, x, x * 0.3, 0.5).family);
      }
      return out;
    };
    expect(fams('jungle').has('treeFern') || fams('jungle').has('cycadTall')).toBe(true);
    expect(fams('swamp').has('lepidodendron')).toBe(true);
    expect(fams('forest').has('ginkgo') || fams('forest').has('magnolia')).toBe(true);
    expect(fams('desert').has('layered')).toBe(true);
    expect(treeChoice('palm', 'jungle', 0, 0, 0.5)).toBeNull();
  });
});
