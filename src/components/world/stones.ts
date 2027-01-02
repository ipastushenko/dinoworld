import type { BufferGeometry } from 'three';

import type { KindDraw } from '@/components/biomes/plantField';
import { fbm } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';

/**
 * The game's stones in the new look: rough rounded boulders with flat facets, darker at the foot,
 * and on top what lies there in each place (moss, sand, snow, ash), for instanced drawing. Size 1
 * is about a metre across. Soft mounds (snowdrifts, dunes) the same way.
 */
interface StoneLook {
  side: RGB;
  top: RGB;
  /** From how far up the top colour covers the stone (0..1 of the facing). */
  cover: number;
}

export const STONE_LOOKS: Record<string, StoneLook> = {
  moss: { side: [0.55, 0.54, 0.5], top: [0.36, 0.5, 0.24], cover: 0.55 },
  grey: { side: [0.6, 0.59, 0.56], top: [0.7, 0.69, 0.64], cover: 0.7 },
  sand: { side: [0.78, 0.6, 0.42], top: [0.88, 0.74, 0.52], cover: 0.6 },
  snow: { side: [0.52, 0.55, 0.6], top: [0.95, 0.97, 1], cover: 0.45 },
  ash: { side: [0.26, 0.23, 0.22], top: [0.4, 0.34, 0.3], cover: 0.6 },
};

/** One boulder: a lumpy dome of `rings` × `sides`, a little wider than high. */
export function stoneGeometry(seed: number, rings: number, sides: number, look: StoneLook) {
  const b = new Builder();
  const base = 0;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const lat = (t * Math.PI) / 2;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const n = fbm(Math.cos(a) * 1.6 + seed * 3.1, Math.sin(a) * 1.6 + t * 2.2, 3, 17 + seed);
      const lump = 1 + n * 0.45;
      const rr = Math.cos(lat) ** 1.2 * 0.5 * lump * (1 + 0.15 * Math.cos(a * 2 + seed));
      const y = Math.sin(lat) ** 0.8 * 0.62 * (0.85 + 0.35 * n) - 0.08;
      const facing = Math.min(1, Math.max(0, (t - (1 - look.cover)) * 3 + n * 0.6));
      const c: RGB = [
        look.side[0] + (look.top[0] - look.side[0]) * facing,
        look.side[1] + (look.top[1] - look.side[1]) * facing,
        look.side[2] + (look.top[2] - look.side[2]) * facing,
      ];
      b.vertex(Math.cos(a) * rr, y, Math.sin(a) * rr, c, 0.72 + 0.3 * t);
    }
  }
  const top = b.vertex(0, 0.62 * (0.95 + 0.2 * Math.sin(seed)) - 0.06, 0, look.top, 1.02);
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < sides; k++) {
      const a = base + i * sides + k;
      const c = base + i * sides + ((k + 1) % sides);
      b.quad(a, a + sides, c, c + sides);
    }
  }
  for (let k = 0; k < sides; k++)
    b.tri(top, base + rings * sides + ((k + 1) % sides), base + rings * sides + k);
  return b.geometry();
}

/** A soft low mound (a snowdrift, a dune): `r` 1 across, long one way. */
export function moundGeometry(seed: number, color: RGB, ridge: number): BufferGeometry {
  const b = new Builder();
  const rings = 6;
  const sides = 16;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const n = fbm(Math.cos(a) + seed, Math.sin(a) + t, 2, 29);
      const r = (1 - t) * (1 + 0.2 * n);
      // Long and lopsided: a steep side against the wind, a gentle one with it.
      const x = Math.cos(a) * r * 1.6;
      const z = Math.sin(a) * r * (Math.sin(a) > 0 ? 0.7 : 1);
      const y = Math.sin((t * Math.PI) / 2) * ridge;
      b.vertex(x, y - 0.05, z, color, 0.85 + 0.2 * t);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k;
      const c = i * sides + ((k + 1) % sides);
      b.quad(a, a + sides, c, c + sides);
    }
  }
  return b.geometry();
}

/** The stone kinds, one per look: three boulders each (by turn), in two steps of detail. */
export function stoneKinds(): KindDraw[] {
  return Object.entries(STONE_LOOKS).map(([name, look]) => ({
    name: `stone/${name}`,
    role: 'tall' as const,
    parts: [
      {
        look: { key: `stone-${name}`, wind: 0, windHeight: 1, canopy: false },
        steps: [
          { geometry: stoneGeometry(name.length, 6, 11, look), far: 110, look: { fadeOut: 12 } },
          {
            geometry: stoneGeometry(name.length, 3, 7, look),
            near: 98,
            far: 520,
            look: { fadeIn: 12 },
          },
        ],
      },
    ],
  }));
}

/** Snowdrifts and dunes. */
export function moundKinds(): KindDraw[] {
  const mound = (name: string, color: RGB, ridge: number, scale: number): KindDraw => ({
    name,
    role: 'tall',
    parts: [
      {
        look: { key: name.replace('/', '-'), wind: 0, windHeight: 1, canopy: false },
        scale: [scale, scale * 0.6, scale],
        steps: [{ geometry: moundGeometry(3, color, ridge), far: 380 }],
      },
    ],
  });
  return [
    mound('snow/drift', [0.93, 0.95, 1], 0.9, 2.6),
    mound('desert/dune', [0.86, 0.7, 0.48], 1.4, 5),
  ];
}
