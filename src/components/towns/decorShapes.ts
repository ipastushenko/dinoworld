import type { BufferGeometry } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { ball, beam, block, faceted, lathe, mix, V } from '@/components/worldLook/build';

/**
 * The marks of the land that are not plants, in the showcases' look: lava rocks with glowing
 * cracks and steaming vents by the volcanoes, an old dinosaur skeleton in the desert, an
 * overturned jeep and a broken helicopter left by old expeditions. (Embers are the hot
 * orange-red that the town material makes glow.)
 */

const EMBER: RGB = [0.95, 0.12, 0.02];
const BASALT: RGB = [0.2, 0.18, 0.18];
const BONE: RGB = [0.92, 0.88, 0.76];
const OLIVE: RGB = [0.42, 0.45, 0.28];
const RUST: RGB = [0.52, 0.3, 0.18];
const TYRE: RGB = [0.1, 0.1, 0.1];
const GLASS: RGB = [0.55, 0.72, 0.78];
const HELI: RGB = [0.84, 0.62, 0.2];
const METAL: RGB = [0.5, 0.52, 0.55];

function lavaRock(): BufferGeometry {
  const b = new Builder();
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1;
    const r = 0.35 + hash2(k, 1, 3) * 0.3;
    ball(
      b,
      V(Math.cos(a) * 0.35, r * 0.5, Math.sin(a) * 0.35),
      r,
      r * 0.75,
      r * 0.9,
      (t) => mix(BASALT, [0.32, 0.28, 0.27], t * 0.5),
      6,
    );
  }
  // Glowing cracks in the ground round the stones.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + hash2(k, 2, 3);
    const l = 0.5 + hash2(k, 3, 3) * 0.5;
    beam(
      b,
      V(Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3),
      V(Math.cos(a) * (0.3 + l), 0.02, Math.sin(a) * (0.3 + l)),
      0.04,
      EMBER,
    );
  }
  return faceted(b);
}

function vent(): BufferGeometry {
  const b = new Builder();
  lathe(
    b,
    V(0, 0, 0),
    [
      [0, 1.2],
      [0.25, 0.9],
      [0.45, 0.5],
      [0.5, 0.42],
    ],
    10,
    (k) => mix(BASALT, [0.38, 0.3, 0.26], k * 0.6),
  );
  lathe(
    b,
    V(0, 0.44, 0),
    [
      [0, 0.4],
      [0.02, 0],
    ],
    10,
    EMBER,
  );
  return faceted(b);
}

function skeleton(): BufferGeometry {
  const b = new Builder();
  // A long spine in the sand, tall ribs (some broken), the skull, the tail.
  const spine = [V(-3, 0.2, 0), V(-1.5, 0.8, 0), V(0, 1.0, 0), V(1.6, 0.85, 0), V(2.6, 0.6, 0)];
  b.tube(spine, 0.16, 0.12, 7, BONE, 0.85);
  b.tube([V(-3, 0.2, 0), V(-4.5, 0.15, 0.4), V(-6, 0.05, 1.2)], 0.12, 0.03, 6, BONE, 0.85);
  for (let k = 0; k < 8; k++) {
    const x = -1.4 + k * 0.38;
    const h = 1.0 - Math.abs(k - 3.5) * 0.08;
    const broken = hash2(k, 1, 11) < 0.25 ? 0.5 : 1;
    for (const s of [-1, 1])
      b.tube(
        [
          V(x, h, 0),
          V(x + 0.05, h + 0.2, s * 0.6),
          V(x + 0.1, h - 0.3 * broken, s * 0.95 * broken),
          V(x + 0.12, 0, s * 0.9 * broken),
        ],
        0.05,
        0.03,
        5,
        mix(BONE, [0.75, 0.68, 0.52], hash2(k, s, 12) * 0.5),
        0.8,
      );
  }
  ball(b, V(3.3, 0.55, 0), 0.55, 0.42, 0.38, BONE, 9);
  b.tube([V(3.6, 0.45, 0), V(4.3, 0.35, 0)], 0.3, 0.16, 7, BONE, 0.85);
  for (const s of [-1, 1]) ball(b, V(3.55, 0.68, s * 0.3), 0.1, 0.08, 0.05, [0.25, 0.2, 0.16], 5);
  return faceted(b);
}

function jeep(): BufferGeometry {
  // On its side (the wheels' axles stand upright), half in the grass.
  const b = new Builder();
  block(b, 0, 0.75, 0.45, 3.4, 1.5, 0.9, mix(OLIVE, RUST, 0.25));
  block(b, -0.4, 0.6, 1.25, 1.4, 1.2, 0.7, OLIVE);
  block(b, 1.55, 0.75, 0.45, 0.2, 1.3, 0.95, RUST);
  for (const x of [-1.15, 1.15])
    for (const y of [0.25, 1.25])
      lathe(
        b,
        V(x, y, -0.26),
        [
          [0, 0.45],
          [0.32, 0.45],
        ],
        12,
        TYRE,
      );
  block(b, -0.4, 1.0, 1.62, 1.1, 0.5, 0.04, GLASS);
  return faceted(b);
}

function wreck(): BufferGeometry {
  const b = new Builder();
  ball(b, V(0, 1.0, 0), 1.7, 1.08, 1.08, (t) => mix(HELI, RUST, (1 - t) * 0.4), 12);
  ball(b, V(1.05, 1.25, 0), 0.75, 0.7, 0.85, GLASS, 8, { from: -Math.PI / 2, to: Math.PI / 2 });
  b.tube([V(-1.3, 1.2, 0), V(-3, 1.35, 0), V(-4.4, 1.5, 0)], 0.32, 0.14, 8, HELI, 0.85);
  block(b, -4.5, 1.7, 0, 0.1, 0.9, 0.5, HELI);
  // The rotor, bent: two blades left, drooping.
  b.tube([V(0, 2.05, 0), V(0, 2.2, 0)], 0.1, 0.1, 6, METAL, 0.8);
  block(b, 0.6, 2.15, 0.9, 4.2, 0.06, 0.22, METAL, 0.5);
  block(b, -0.5, 1.95, -0.6, 2.8, 0.06, 0.22, METAL, -1.2);
  for (const s of [-1, 1]) beam(b, V(-1.4, 0.08, s * 0.72), V(1.4, 0.08, s * 0.72), 0.05, METAL);
  return faceted(b);
}

export type DecorShape = 'lavaRock' | 'vent' | 'skeleton' | 'jeep' | 'wreck';

let made: Record<DecorShape, BufferGeometry> | null = null;

export function decorShapes(): Record<DecorShape, BufferGeometry> {
  made ??= {
    lavaRock: lavaRock(),
    vent: vent(),
    skeleton: skeleton(),
    jeep: jeep(),
    wreck: wreck(),
  };
  return made;
}
