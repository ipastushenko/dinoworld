import { Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { hash2 } from '@/components/jungle/noise';
import { Builder, crownGeometry, trunkGeometry, type RGB } from '@/components/jungle/plantShapes';

import type { KindDraw } from '../plantField';

import { tinted } from './common';

const NEEDLES: RGB = [0.16, 0.3, 0.22];
const TIPS: RGB = [0.3, 0.46, 0.3];
const BARK: RGB = [0.36, 0.27, 0.22];

/**
 * A spruce 1 m tall: a thin dark trunk and tiers of drooping skirts of needles, wide at the
 * foot and narrowing to a sharp top; each skirt's edge is jagged (branch tips hang lower).
 */
export function spruceGeometry(tiers: number, sides: number, seed = 1): BufferGeometry {
  const b = new Builder();
  if (tiers > 2) {
    const trunk: Vector3[] = [new Vector3(0, 0, 0), new Vector3(0, 0.5, 0)];
    b.tube(trunk, 0.03, 0.02, 5, BARK, 0.6);
  }
  const bottom = 0.1;
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers;
    const y0 = bottom + (1 - bottom) * f * 0.92;
    const h = ((1 - bottom) / tiers) * 1.9;
    const r = 0.36 * (1 - f) ** 0.9 + 0.04;
    const apex = b.vertex(0, Math.min(1, y0 + h), 0, TIPS, 1.05);
    const ring: number[] = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2 + t * 0.7 + seed;
      const tip = k % 2 === 0;
      const rr = r * (tip ? 1 : 0.72) * (0.9 + hash2(t, k, seed) * 0.2);
      const droop = tip ? -0.04 : 0.02;
      ring.push(
        b.vertex(Math.cos(a) * rr, y0 + droop, Math.sin(a) * rr, tip ? TIPS : NEEDLES, 0.62),
      );
    }
    for (let k = 0; k < sides; k++) b.tri(apex, ring[(k + 1) % sides] ?? 0, ring[k] ?? 0);
    // The skirt's underside, darker (seen from below when flying low or on a slope).
    const under = b.vertex(0, y0 + h * 0.25, 0, NEEDLES, 0.35);
    for (let k = 0; k < sides; k++) b.tri(under, ring[k] ?? 0, ring[(k + 1) % sides] ?? 0);
  }
  return b.geometry();
}

/** A bilberry bush: a low heap of small dark leaves with blue-black berries on top. */
export function bilberryGeometry(seed: number): BufferGeometry {
  const leaves = tinted(crownGeometry(6, 1, 0), [0.32, 0.5, 0.3]);
  leaves.scale(0.8, 0.6, 0.8);
  leaves.translate(0, 0.25, 0);
  const b = new Builder();
  const berry: RGB = [0.24, 0.3, 0.62];
  for (let i = 0; i < 26; i++) {
    const a = hash2(seed, i) * Math.PI * 2;
    const r = 0.08 + hash2(seed, i + 30) * 0.3;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = 0.38 + (0.38 - r) * 0.5;
    const s = 0.055;
    const top = b.vertex(x, y + s, z, berry, 1.25);
    const p1 = b.vertex(x + s, y - s * 0.5, z, berry, 0.8);
    const p2 = b.vertex(x - s * 0.5, y - s * 0.5, z + s * 0.87, berry, 0.8);
    const p3 = b.vertex(x - s * 0.5, y - s * 0.5, z - s * 0.87, berry, 0.8);
    b.tri(top, p2, p1);
    b.tri(top, p3, p2);
    b.tri(top, p1, p3);
  }
  const berries = b.geometry();
  const out = mergeGeometries([leaves, berries]);
  leaves.dispose();
  berries.dispose();
  return out;
}

/** Moss: a soft low cushion, bright green, with a lighter top. */
export function mossGeometry(): BufferGeometry {
  const g = tinted(crownGeometry(5, 1, 0), [0.56, 0.74, 0.3]);
  g.scale(1.8, 0.16, 1.8);
  return g;
}

/** A giant old pine: a long bare reddish trunk and a small flat crown high up. */
export function oldPineTrunk(): BufferGeometry {
  return tinted(trunkGeometry(9, 1), [0.95, 0.72, 0.6]);
}

/** Spruces, bilberry under them, moss on the ground. */
export function taigaKinds(): KindDraw[] {
  return [
    {
      name: 'spruce',
      role: 'tall',
      parts: [
        {
          look: { key: 'taiga-spruce', wind: 0.12, windHeight: 18, flutter: 0.02 },
          scale: [14, 26, 14],
          steps: [
            { geometry: spruceGeometry(9, 12), far: 110, look: { fadeOut: 15 } },
            {
              geometry: spruceGeometry(6, 8),
              near: 95,
              far: 280,
              look: { fadeIn: 15, fadeOut: 20 },
            },
            { geometry: spruceGeometry(3, 6), near: 260, far: 900, look: { fadeIn: 20 } },
          ],
        },
      ],
    },
    {
      name: 'bilberry',
      role: 'under',
      parts: [
        {
          look: { key: 'taiga-bilberry', wind: 0.03, windHeight: 0.5, shrink: true },
          steps: [{ geometry: bilberryGeometry(3), far: 70 }],
        },
      ],
    },
    {
      name: 'moss',
      role: 'cover',
      parts: [
        {
          look: { key: 'taiga-moss', wind: 0, windHeight: 1, shrink: true },
          steps: [{ geometry: mossGeometry(), far: 90 }],
        },
      ],
    },
  ];
}

/** The spruce the long-necks eat from. */
export const spruceFeed = (): BufferGeometry => {
  const g = spruceGeometry(7, 10, 3);
  g.scale(2.6, 2.4, 2.6);
  g.translate(0, -1.2, 0);
  return g;
};
