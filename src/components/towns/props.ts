import type { BufferGeometry } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { ball, beam, block, faceted, IRON, lathe, mix, V } from '@/components/worldLook/build';

/**
 * Small things found about the valley, in the showcases' look (vertex colours under the toon
 * light): berries on a leafy sprig, a meaty bone, an open diary page, a pile of old planks and
 * scrap, the lost lab's table under its flask. Each is made once and shared.
 */

const WOOD: RGB = [0.56, 0.4, 0.26];
const WOOD_DARK: RGB = [0.36, 0.25, 0.16];
const LEAF: RGB = [0.3, 0.52, 0.22];
const BERRY: RGB = [0.82, 0.16, 0.24];
const MEAT: RGB = [0.66, 0.26, 0.18];
const BONE: RGB = [0.94, 0.9, 0.8];
const PAPER: RGB = [0.95, 0.91, 0.8];
const COVER: RGB = [0.48, 0.29, 0.16];
const METAL: RGB = [0.6, 0.63, 0.66];
const TABLE: RGB = [0.84, 0.86, 0.85];

function berries(): BufferGeometry {
  const b = new Builder();
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3;
    const r = 0.13 + hash2(k, 1, 5) * 0.06;
    b.tube(
      [
        V(0, 0, 0),
        V(Math.cos(a) * 0.18, 0.1, Math.sin(a) * 0.18),
        V(Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3),
      ],
      0.07,
      0.01,
      4,
      mix(LEAF, [0.2, 0.35, 0.1], hash2(k, 2, 5)),
      0.8,
    );
    const p = V(Math.cos(a + 0.6) * r, 0.1 + (k % 2) * 0.1, Math.sin(a + 0.6) * r);
    ball(b, p, 0.09, 0.09, 0.09, mix(BERRY, [1, 0.5, 0.5], hash2(k, 3, 5) * 0.3), 8);
    ball(b, p.clone().add(V(0.03, 0.06, 0.03)), 0.025, 0.02, 0.025, [1, 0.8, 0.8], 4);
  }
  return faceted(b);
}

function meat(): BufferGeometry {
  const b = new Builder();
  ball(b, V(0, 0.16, 0.05), 0.2, 0.16, 0.24, (k) => mix(MEAT, [0.85, 0.45, 0.3], k * 0.4), 10);
  b.tube([V(0, 0.15, -0.12), V(0, 0.15, -0.42)], 0.045, 0.04, 6, BONE, 0.9);
  for (const s of [-1, 1]) ball(b, V(s * 0.04, 0.15, -0.44), 0.05, 0.05, 0.05, BONE, 6);
  return faceted(b);
}

function page(): BufferGeometry {
  const b = new Builder();
  block(b, 0, 0.015, 0, 0.62, 0.03, 0.44, COVER);
  // Two pages lifted like an open book, with lines of writing.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const x0 = s * (0.01 + (k / 6) * 0.28);
      const x1 = s * (0.01 + ((k + 1) / 6) * 0.28);
      const y0 = 0.035 + Math.sin((k / 6) * Math.PI) * 0.04;
      const y1 = 0.035 + Math.sin(((k + 1) / 6) * Math.PI) * 0.04;
      const v = [
        b.vertex(x0, y0, -0.2, PAPER, 1),
        b.vertex(x1, y1, -0.2, PAPER, 1),
        b.vertex(x1, y1, 0.2, PAPER, 1),
        b.vertex(x0, y0, 0.2, PAPER, 1),
      ];
      if (s > 0) b.quad(v[0] ?? 0, v[3] ?? 0, v[1] ?? 0, v[2] ?? 0);
      else b.quad(v[0] ?? 0, v[1] ?? 0, v[3] ?? 0, v[2] ?? 0);
    }
  }
  for (const z of [-0.1, -0.03, 0.04, 0.11])
    block(b, 0.15, 0.078, z, 0.18, 0.004, 0.012, [0.45, 0.38, 0.28]);
  return faceted(b);
}

function debris(): BufferGeometry {
  const b = new Builder();
  for (let i = 0; i < 5; i++)
    block(
      b,
      (i - 2) * 0.1,
      0.06 + i * 0.07,
      (i % 2) * 0.12 - 0.05,
      1.3 - i * 0.08,
      0.07,
      0.2,
      mix(WOOD, WOOD_DARK, hash2(i, 1, 9) * 0.6),
      i * 0.6,
    );
  // A rusty wheel rim and a bent pipe among the planks.
  lathe(
    b,
    V(0.35, 0.22, -0.2),
    [
      [0, 0.18],
      [0.06, 0.18],
    ],
    12,
    mix(METAL, [0.55, 0.32, 0.18], 0.4),
  );
  beam(b, V(-0.5, 0.1, 0.25), V(-0.1, 0.32, 0.35), 0.035, METAL);
  return faceted(b);
}

function flaskTable(): BufferGeometry {
  const b = new Builder();
  block(b, 0, 0.82, 0, 1.3, 0.08, 0.8, TABLE);
  for (const dx of [-0.55, 0.55])
    for (const dz of [-0.32, 0.32])
      b.tube([V(dx, 0, dz), V(dx, 0.8, dz)], 0.04, 0.035, 6, METAL, 0.8);
  lathe(
    b,
    V(0, 0.86, 0),
    [
      [0, 0.25],
      [0.06, 0.24],
    ],
    12,
    IRON,
  );
  for (const [x, z, h] of [
    [0.42, 0.2, 0.3],
    [0.5, -0.15, 0.24],
  ] as const)
    b.tube([V(x, 0.86, z), V(x, 0.86 + h, z)], 0.04, 0.04, 8, [0.8, 0.9, 0.86], 1);
  return faceted(b);
}

let made: Record<'berries' | 'meat' | 'page' | 'debris' | 'flaskTable', BufferGeometry> | null =
  null;

export function propShapes() {
  made ??= {
    berries: berries(),
    meat: meat(),
    page: page(),
    debris: debris(),
    flaskTable: flaskTable(),
  };
  return made;
}
