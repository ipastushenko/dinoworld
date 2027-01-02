import type { BufferGeometry } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { ball, beam, faceted, mix, V } from '@/components/worldLook/build';

/**
 * The hunter's things in the valley's look (vertex colours under the toon light): the sleep dart
 * in flight (a steel needle, a brass collar, a glass barrel of violet sleep, a fluffy tuft) and
 * the net trap on the ground (a rope ring, a knotted net, pegs and stones holding it down).
 * Each is made once and shared.
 */

const STEEL: RGB = [0.78, 0.8, 0.84];
const BRASS: RGB = [0.86, 0.66, 0.3];
const GLASS: RGB = [0.84, 0.9, 0.95];
const SLEEP: RGB = [0.62, 0.42, 0.95];
const TUFT: RGB = [0.78, 0.58, 1];
const ROPE: RGB = [0.78, 0.66, 0.46];
const ROPE_DARK: RGB = [0.58, 0.46, 0.3];
const PEG: RGB = [0.5, 0.35, 0.22];
const STONE: RGB = [0.55, 0.54, 0.5];

/** The dart flies along +z: the needle in front, the tuft behind. About half a metre long. */
function dart(): BufferGeometry {
  const b = new Builder();
  // Needle and its brass collar.
  b.tube([V(0, 0, 0.16), V(0, 0, 0.3)], 0.009, 0.003, 5, STEEL, 0.85);
  b.tube([V(0, 0, 0.12), V(0, 0, 0.17)], 0.036, 0.016, 8, BRASS, 0.8);
  // The glass barrel with the violet sleep inside, a brass ring at its back.
  b.tube([V(0, 0, -0.1), V(0, 0, 0.13)], 0.036, 0.036, 8, GLASS, 0.9);
  b.tube([V(0, 0, -0.08), V(0, 0, 0.1)], 0.028, 0.028, 8, SLEEP, 0.8);
  b.tube([V(0, 0, -0.13), V(0, 0, -0.1)], 0.04, 0.04, 8, BRASS, 0.8);
  // The fluffy tuft that keeps it straight.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const r = 0.035 + hash2(k, 1, 3) * 0.015;
    ball(
      b,
      V(Math.cos(a) * r, Math.sin(a) * r, -0.19 - hash2(k, 2, 3) * 0.05),
      0.045,
      0.045,
      0.07,
      mix(TUFT, [1, 1, 1], hash2(k, 3, 3) * 0.35),
      6,
    );
  }
  ball(b, V(0, 0, -0.2), 0.05, 0.05, 0.08, TUFT, 6);
  return faceted(b);
}

/** The net trap: 2.2 m across, lying on the ground (y = 0). */
function netTrap(): BufferGeometry {
  const b = new Builder();
  const R = 1.1;
  const ring = Array.from({ length: 25 }, (_, k) => {
    const a = (k / 24) * Math.PI * 2;
    const wob = 1 + (hash2(k % 24, 1, 11) - 0.5) * 0.04;
    return V(Math.cos(a) * R * wob, 0.06, Math.sin(a) * R * wob);
  });
  b.tube(ring, 0.05, 0.05, 6, ROPE, 0.75);
  // The knotted net across: ropes one way and the other, sagging a little in the middle.
  for (const turn of [0, Math.PI / 2]) {
    for (let k = -3; k <= 3; k++) {
      const off = (k / 3.6) * R;
      const half = Math.sqrt(Math.max(0, R * R - off * off));
      const pts = [-1, -0.5, 0, 0.5, 1].map((t) => {
        const along = t * half;
        const x = Math.cos(turn) * along - Math.sin(turn) * off;
        const z = Math.sin(turn) * along + Math.cos(turn) * off;
        return V(x, 0.05 - (1 - t * t) * 0.02, z);
      });
      b.tube(pts, 0.014, 0.014, 4, k % 2 ? ROPE_DARK : ROPE, 0.8);
    }
  }
  // Knots where the ropes cross.
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      const x = (i / 3.6) * R;
      const z = (j / 3.6) * R;
      if (Math.hypot(x, z) > R * 0.93) continue;
      ball(b, V(x, 0.045, z), 0.025, 0.02, 0.025, ROPE_DARK, 4);
    }
  // Four pegs and four stones hold it down.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    const p = V(Math.cos(a) * (R + 0.08), 0, Math.sin(a) * (R + 0.08));
    beam(b, p.clone().setY(-0.1), p.clone().setY(0.22), 0.035, PEG);
    ball(b, p.clone().setY(0.24), 0.04, 0.03, 0.04, mix(PEG, [0.2, 0.15, 0.1], 0.3), 5);
    const a2 = a + Math.PI / 4;
    ball(
      b,
      V(Math.cos(a2) * R, 0.06, Math.sin(a2) * R),
      0.12 + hash2(k, 5, 11) * 0.04,
      0.08,
      0.1,
      mix(STONE, [0.7, 0.68, 0.62], hash2(k, 6, 11)),
      6,
    );
  }
  return faceted(b);
}

let made: { dart: BufferGeometry; netTrap: BufferGeometry } | null = null;

export function huntShapes() {
  made ??= { dart: dart(), netTrap: netTrap() };
  return made;
}
