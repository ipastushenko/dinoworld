import { Group, Mesh, type BufferGeometry, type Material } from 'three';

import { Builder, type RGB } from '@/components/jungle/plantShapes';
import type { HatId, HeroKind, PackId } from '@/game/outfit';

import { ball, beam, block, IRON, lathe, mix, V } from './build';

/**
 * The explorer, made anew for the showcase: the same child as in the game (big head, jacket,
 * hat and backpack from the shop, the sleep-dart rifle on the back), but round and detailed.
 * Built in parts on joints — hips, head, shoulders, hips and knees — so one model can stand,
 * walk, run, chop, dig and sit in a saddle. One mesh per part, all on one material.
 */

export interface HeroLook {
  hat: HatId;
  pack: PackId;
  kind: HeroKind;
  jacket: RGB;
}
export type Tool = 'none' | 'axe' | 'shovel';

const SKIN: RGB = [0.95, 0.79, 0.63];
const CHEEK: RGB = [0.96, 0.6, 0.6];
const HAIR: RGB = [0.42, 0.27, 0.14];
const TROUSERS: RGB = [0.3, 0.37, 0.23];
const BOOT: RGB = [0.33, 0.22, 0.13];
const BELT: RGB = [0.36, 0.24, 0.13];
const GOLD: RGB = [0.95, 0.76, 0.2];
const DARK: RGB = [0.1, 0.09, 0.09];
const WOOD: RGB = [0.55, 0.38, 0.22];

/** Where the joints are (metres, standing; the feet at 0). */
export const HIP_Y = 0.82;
const THIGH = 0.4;
const SHOULDER: [number, number] = [0.36, 0.62];
const NECK_Y = 0.8;

function hat(b: Builder, id: HatId) {
  // Built round the head's middle (0.18 over the neck joint; the head's top is 0.28 over it).
  const H = (x: number, y: number, z: number) => V(x, y + 0.18, z);
  switch (id) {
    case 'safari': {
      const c: RGB = [0.78, 0.7, 0.48];
      lathe(
        b,
        H(0, 0.19, 0),
        [
          [0, 0.47],
          [0.02, 0.46],
          [0.05, 0.3],
        ],
        20,
        c,
      );
      lathe(
        b,
        H(0, 0.22, 0),
        [
          [0, 0.27],
          [0.14, 0.25],
          [0.21, 0.17],
          [0.23, 0.02],
        ],
        16,
        c,
      );
      lathe(
        b,
        H(0, 0.23, 0),
        [
          [0, 0.272],
          [0.06, 0.262],
        ],
        16,
        [0.45, 0.3, 0.18],
      );
      return;
    }
    case 'cap': {
      const red: RGB = [0.88, 0.27, 0.23];
      ball(b, H(0, 0.2, 0), 0.29, 0.2, 0.29, red, 16, { cap: 0.5 });
      ball(b, H(0, 0.4, 0), 0.04, 0.03, 0.04, [0.95, 0.95, 0.95], 6);
      lathe(
        b,
        H(0, 0.2, 0.18),
        [
          [0, 0.001],
          [0, 0.2],
        ],
        12,
        red,
        {
          sz: 1.3,
          from: 0.1,
          to: Math.PI - 0.1,
        },
      );
      return;
    }
    case 'top': {
      const black: RGB = [0.13, 0.13, 0.15];
      lathe(
        b,
        H(0, 0.2, 0),
        [
          [0, 0.4],
          [0.03, 0.39],
          [0.05, 0.25],
        ],
        20,
        black,
      );
      lathe(
        b,
        H(0, 0.22, 0),
        [
          [0, 0.23],
          [0.5, 0.25],
          [0.52, 0.02],
        ],
        16,
        black,
      );
      lathe(
        b,
        H(0, 0.25, 0),
        [
          [0, 0.236],
          [0.08, 0.238],
        ],
        16,
        [0.8, 0.3, 0.25],
      );
      return;
    }
    case 'hood': {
      const green: RGB = [0.31, 0.6, 0.23];
      ball(b, H(0, 0.05, 0), 0.33, 0.33, 0.34, green, 16, {
        cap: 0.62,
        from: Math.PI * 0.7,
        to: Math.PI * 2.3,
      });
      for (let k = 0; k < 5; k++) {
        const p = H(0, 0.42 - k * 0.1, -0.06 - k * 0.07);
        lathe(
          b,
          p,
          [
            [0, 0.07],
            [0.16, 0],
          ],
          4,
          GOLD,
          { sz: 0.5 },
        );
      }
      for (const x of [-0.13, 0.13]) {
        ball(b, H(x, 0.34, 0.22), 0.06, 0.06, 0.05, [0.97, 0.97, 0.95], 8);
        ball(b, H(x, 0.35, 0.265), 0.025, 0.025, 0.02, DARK, 6);
      }
      // The little teeth along the hood's edge.
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * 0.58 + (k / 6) * Math.PI * 0.84 - Math.PI * 0.42;
        const p = H(Math.cos(a) * 0.3, 0.28, Math.sin(a) * 0.3 + 0.03);
        lathe(
          b,
          p,
          [
            [0, 0.025],
            [-0.06, 0],
          ],
          4,
          [0.98, 0.98, 0.95],
        );
      }
      return;
    }
    case 'crown': {
      lathe(
        b,
        H(0, 0.2, 0),
        [
          [0, 0.25],
          [0.15, 0.26],
          [0.16, 0.24],
          [0, 0.23],
        ],
        18,
        GOLD,
      );
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
        const p = H(Math.cos(a) * 0.245, 0.35, Math.sin(a) * 0.245);
        lathe(
          b,
          p,
          [
            [0, 0.05],
            [0.15, 0],
          ],
          4,
          GOLD,
        );
        ball(b, p.clone().setY(0.52), 0.025, 0.025, 0.025, GOLD, 6);
      }
      ball(b, H(0, 0.28, 0.255), 0.045, 0.045, 0.03, [0.9, 0.15, 0.15], 8);
      for (const a of [0.6, 2.5])
        ball(
          b,
          H(Math.cos(a) * 0.255, 0.28, Math.sin(a) * 0.255),
          0.03,
          0.03,
          0.03,
          [0.2, 0.5, 0.95],
          6,
        );
      return;
    }
    case 'digger': {
      const pale: RGB = [0.92, 0.87, 0.73];
      lathe(
        b,
        H(0, 0.19, 0),
        [
          [0, 0.5],
          [0.03, 0.48],
          [0.05, 0.3],
        ],
        22,
        pale,
      );
      ball(b, H(0, 0.2, 0), 0.3, 0.27, 0.32, pale, 18, { cap: 0.5 });
      lathe(
        b,
        H(0, 0.21, 0),
        [
          [0, 0.305],
          [0.07, 0.3],
        ],
        18,
        [0.42, 0.29, 0.17],
      );
      ball(b, H(0, 0.48, 0), 0.03, 0.02, 0.03, pale, 6);
      return;
    }
  }
}

function hair(b: Builder, kind: HeroKind) {
  ball(b, V(0, 0.2, -0.02), 0.29, 0.29, 0.29, HAIR, 16, {
    cap: 0.62,
    from: Math.PI * 0.62,
    to: Math.PI * 2.38,
  });
  // A fringe over the forehead.
  for (let k = 0; k < 5; k++) {
    const x = -0.16 + k * 0.08;
    ball(b, V(x, 0.36 - Math.abs(x) * 0.25, 0.2), 0.07, 0.045, 0.05, HAIR, 6);
  }
  if (kind !== 'girl') return;
  for (const side of [-1, 1]) {
    const top = V(side * 0.24, 0.12, -0.1);
    for (let k = 0; k < 4; k++)
      ball(
        b,
        top.clone().add(V(side * 0.02 * k, -k * 0.09, -0.02 * k)),
        0.06,
        0.055,
        0.06,
        HAIR,
        8,
      );
    const end = top.clone().add(V(side * 0.08, -0.36, -0.08));
    for (const s of [-1, 1])
      ball(b, end.clone().add(V(s * 0.06, 0, 0)), 0.06, 0.04, 0.03, [0.9, 0.27, 0.25], 6);
    ball(b, end, 0.03, 0.03, 0.03, [0.8, 0.2, 0.2], 6);
  }
}

function head(look: HeroLook): Builder {
  const b = new Builder();
  // The neck, then the head (its middle 0.18 over the neck joint).
  lathe(
    b,
    V(0, -0.06, 0),
    [
      [0, 0.085],
      [0.12, 0.08],
    ],
    10,
    SKIN,
  );
  ball(b, V(0, 0.18, 0), 0.27, 0.28, 0.26, SKIN, 18);
  for (const s of [-1, 1]) {
    ball(b, V(s * 0.27, 0.17, 0), 0.04, 0.07, 0.05, mix(SKIN, CHEEK, 0.3), 8);
    // Eyes with a glint, brows, pink cheeks.
    ball(b, V(s * 0.1, 0.2, 0.235), 0.045, 0.055, 0.03, DARK, 8);
    ball(b, V(s * 0.1 + 0.015, 0.22, 0.262), 0.014, 0.014, 0.01, [1, 1, 1], 6);
    block(b, s * 0.1, 0.29, 0.235, 0.09, 0.02, 0.02, HAIR, s * 0.15);
    ball(b, V(s * 0.16, 0.1, 0.2), 0.05, 0.035, 0.02, CHEEK, 8);
  }
  ball(b, V(0, 0.14, 0.27), 0.035, 0.035, 0.035, mix(SKIN, CHEEK, 0.35), 8);
  // The smile: a row of little dark-red beads in an arc.
  for (let k = 0; k < 7; k++) {
    const a = -0.9 + (k / 6) * 1.8;
    ball(
      b,
      V(Math.sin(a) * 0.08, 0.06 - Math.cos(a) * 0.025 + 0.02, 0.245),
      0.014,
      0.012,
      0.01,
      [0.6, 0.2, 0.2],
      5,
    );
  }
  hair(b, look.kind);
  hat(b, look.hat);
  return b;
}

function pack(b: Builder, id: PackId) {
  // Built on the back of the torso (its back is at z = -0.19).
  const at = V(0, 0.36, -0.3);
  switch (id) {
    case 'leather': {
      const c: RGB = [0.48, 0.3, 0.16];
      block(b, at.x, at.y, at.z, 0.44, 0.5, 0.2, c);
      block(b, at.x, at.y + 0.18, at.z - 0.01, 0.46, 0.18, 0.22, mix(c, DARK, 0.2));
      block(b, at.x, at.y - 0.1, at.z - 0.12, 0.3, 0.2, 0.06, mix(c, [1, 1, 1], 0.08));
      block(b, at.x, at.y + 0.1, at.z - 0.125, 0.05, 0.05, 0.02, GOLD);
      beam(
        b,
        at.clone().add(V(-0.24, 0.26, 0)),
        at.clone().add(V(0.24, 0.26, 0)),
        0.065,
        [0.6, 0.15, 0.12],
      );
      return;
    }
    case 'dino': {
      const g: RGB = [0.31, 0.6, 0.23];
      ball(b, at, 0.25, 0.3, 0.17, g, 14);
      ball(b, at.clone().add(V(0, -0.04, -0.08)), 0.2, 0.22, 0.12, mix(g, GOLD, 0.45), 12);
      for (let k = 0; k < 4; k++) {
        const p = at.clone().add(V(0, 0.28 - k * 0.15, -0.15 + k * 0.01));
        beam(b, p, p.clone().add(V(0, 0.07, -0.08)), 0.035, GOLD);
      }
      beam(b, at.clone().add(V(0, -0.24, -0.05)), at.clone().add(V(0.12, -0.42, -0.2)), 0.06, g);
      for (const s of [-1, 1]) {
        ball(b, at.clone().add(V(s * 0.08, 0.18, -0.16)), 0.035, 0.035, 0.02, [1, 1, 1], 6);
        ball(b, at.clone().add(V(s * 0.08, 0.18, -0.18)), 0.016, 0.016, 0.01, DARK, 5);
      }
      return;
    }
    case 'rocket': {
      for (const x of [-0.13, 0.13]) {
        const p = at.clone().add(V(x, -0.28, 0));
        lathe(
          b,
          p,
          [
            [0, 0.1],
            [0.56, 0.11],
          ],
          12,
          [0.85, 0.87, 0.9],
        );
        lathe(
          b,
          p.clone().add(V(0, 0.56, 0)),
          [
            [0, 0.11],
            [0.12, 0.07],
            [0.2, 0],
          ],
          12,
          [0.88, 0.27, 0.23],
        );
        lathe(
          b,
          p.clone().add(V(0, 0.2, 0)),
          [
            [0, 0.112],
            [0.06, 0.112],
          ],
          12,
          [0.2, 0.45, 0.85],
        );
        lathe(
          b,
          p,
          [
            [0, 0.07],
            [-0.16, 0],
          ],
          8,
          [1, 0.62, 0.2],
          { shade: () => 1.4 },
        );
        lathe(
          b,
          p,
          [
            [0, 0.05],
            [-0.1, 0],
          ],
          8,
          [1, 0.9, 0.5],
          { shade: () => 1.5 },
        );
      }
      block(b, at.x, at.y, at.z + 0.05, 0.2, 0.12, 0.08, IRON);
      return;
    }
    case 'golden': {
      block(b, at.x, at.y, at.z, 0.44, 0.5, 0.2, GOLD);
      block(b, at.x, at.y + 0.18, at.z - 0.01, 0.46, 0.18, 0.22, mix(GOLD, [0.6, 0.4, 0.1], 0.35));
      ball(b, at.clone().add(V(0, -0.06, -0.11)), 0.06, 0.06, 0.01, [0.85, 0.6, 0.12], 10);
      return;
    }
  }
}

function torso(look: HeroLook, withRifle = true): Builder {
  const b = new Builder();
  const j = look.jacket;
  const sz = 0.64;
  lathe(
    b,
    V(0, -0.06, 0),
    [
      [0, 0.27],
      [0.12, 0.28],
      [0.4, 0.3],
      [0.62, 0.31],
      [0.72, 0.24],
      [0.78, 0.12],
    ],
    14,
    (k) => mix(j, [1, 1, 1], 0.05 * k),
    { sz },
  );
  // Collar, belt and buckle, buttons, two pockets.
  lathe(
    b,
    V(0, 0.66, 0),
    [
      [0, 0.17],
      [0.07, 0.14],
    ],
    12,
    mix(j, [1, 1, 1], 0.3),
    { sz: 0.9 },
  );
  lathe(
    b,
    V(0, 0.02, 0),
    [
      [0, 0.285],
      [0.08, 0.29],
    ],
    14,
    BELT,
    { sz },
  );
  block(b, 0, 0.06, 0.19, 0.09, 0.07, 0.03, GOLD);
  for (let k = 0; k < 3; k++) ball(b, V(0, 0.22 + k * 0.14, 0.196), 0.022, 0.022, 0.01, DARK, 6);
  for (const s of [-1, 1]) {
    block(b, s * 0.15, 0.3, 0.175, 0.12, 0.11, 0.03, mix(j, DARK, 0.18), s * -0.2);
    block(b, s * 0.15, 0.355, 0.18, 0.13, 0.03, 0.035, mix(j, DARK, 0.3), s * -0.2);
    // Backpack straps over the shoulders.
    beam(b, V(s * 0.17, 0.72, 0.03), V(s * 0.19, 0.1, 0.17), 0.025, BELT);
  }
  pack(b, look.pack);
  // The sleep-dart rifle slung across the back (darts only: the hunter never shoots).
  if (withRifle) rifleOn(b, V(-0.32, 0.05, -0.48), V(0.34, 0.75, -0.48));
  return b;
}

function rifleOn(b: Builder, a: ReturnType<typeof V>, e: ReturnType<typeof V>) {
  beam(b, a, e, 0.04, [0.4, 0.44, 0.5]);
  beam(b, a, a.clone().lerp(e, 0.3), 0.05, WOOD);
  ball(b, e, 0.06, 0.06, 0.06, [0.7, 0.55, 1], 8);
}

/**
 * The sleep-dart rifle on its own (the game moves it from the back to the hands when a
 * dinosaur is near): along +z from the stock at the origin to the glowing dart tip.
 */
export function rifleGeometry(): BufferGeometry {
  const b = new Builder();
  rifleOn(b, V(0, 0, -0.38), V(0, 0, 0.38));
  // The grip under it.
  block(b, 0, -0.1, -0.12, 0.06, 0.16, 0.08, WOOD);
  return b.geometry(true);
}

/**
 * A saddle for a back `width` metres wide each side: a red blanket draped over it (both faces,
 * a curved sheet round the back), the leather seat with a horn on top, and straps down the
 * flanks to the stirrups. Its top is at 0, over the middle of the back.
 */
export function saddleBuilder(width = 0.3): Builder {
  const b = new Builder();
  const red: RGB = [0.75, 0.2, 0.18];
  const hem: RGB = [0.92, 0.78, 0.3];
  const leather: RGB = [0.45, 0.28, 0.15];
  // Round the back from the top down each flank (most of a half circle on a narrow back).
  const r = Math.max(0.16, width) + 0.03;
  const reach = Math.min(1.35, 0.55 / r);
  const ACROSS = 12;
  const ALONG = 5;
  const long = Math.min(0.5, 0.22 + r * 0.4);
  const rows: number[][] = [];
  for (let j = 0; j <= ALONG; j++) {
    const z = (j / ALONG - 0.5) * 2 * long;
    // The ends rounded: a little shorter down the flanks.
    const end = Math.abs(j / ALONG - 0.5) * 2;
    const row: number[] = [];
    for (let k = 0; k <= ACROSS; k++) {
      const a = (k / ACROSS - 0.5) * 2 * reach * (1 - 0.18 * end * end);
      const edge = k === 0 || k === ACROSS || j === 0 || j === ALONG;
      row.push(b.vertex(Math.sin(a) * r, Math.cos(a) * r - r + 0.01, z, edge ? hem : red));
    }
    rows.push(row);
  }
  for (let j = 0; j < ALONG; j++)
    for (let k = 0; k < ACROSS; k++) {
      const a = rows[j]?.[k] ?? 0;
      const c = rows[j]?.[k + 1] ?? 0;
      const d = rows[j + 1]?.[k] ?? 0;
      const e = rows[j + 1]?.[k + 1] ?? 0;
      b.quad(a, c, d, e);
      b.quad(c, a, e, d);
    }
  ball(b, V(0, 0.03, 0), 0.2, 0.06, 0.26, leather, 12);
  ball(b, V(0, 0.08, 0.2), 0.05, 0.08, 0.045, leather, 8);
  ball(b, V(0, 0.08, -0.22), 0.16, 0.06, 0.045, leather, 8);
  for (const s of [-1, 1]) {
    // Down the flank from where the blanket ends, the stirrup under it.
    const a = reach * 0.92;
    const top = V(s * Math.sin(a) * (r + 0.01), Math.cos(a) * r - r, 0.04);
    const foot = V(top.x + s * 0.05, top.y - 0.42, 0.1);
    beam(b, top, foot, 0.015, leather);
    lathe(
      b,
      V(foot.x, foot.y - 0.05, foot.z),
      [
        [0, 0.06],
        [0.03, 0.06],
      ],
      8,
      [0.6, 0.6, 0.62],
    );
  }
  return b;
}

function arm(look: HeroLook, tool: Tool, right: boolean): Builder {
  const b = new Builder();
  const j = look.jacket;
  lathe(
    b,
    V(0, -0.5, 0),
    [
      [0, 0.075],
      [0.42, 0.085],
      [0.5, 0.09],
    ],
    10,
    j,
    {
      shade: (k) => 0.8 + 0.2 * k,
    },
  );
  ball(b, V(0, 0, 0), 0.095, 0.1, 0.095, j, 10);
  lathe(
    b,
    V(0, -0.53, 0),
    [
      [0, 0.08],
      [0.05, 0.085],
    ],
    10,
    mix(j, [1, 1, 1], 0.3),
  );
  ball(b, V(0, -0.61, 0.01), 0.075, 0.085, 0.07, SKIN, 10);
  if (!right || tool === 'none') return b;
  // The tool goes on from the fist along the arm; the blade faces the way the arm swings (-z).
  if (tool === 'axe') {
    beam(b, V(0, -0.5, 0), V(0, -1.36, 0), 0.03, WOOD);
    block(b, 0, -1.27, -0.07, 0.05, 0.16, 0.16, [0.6, 0.62, 0.66]);
    block(b, 0, -1.27, -0.16, 0.03, 0.22, 0.04, [0.88, 0.9, 0.93]);
  } else {
    beam(b, V(0, -0.3, 0), V(0, -1.42, 0), 0.028, WOOD);
    beam(b, V(-0.08, -0.3, 0), V(0.08, -0.3, 0), 0.03, WOOD);
    block(b, 0, -1.58, 0, 0.24, 0.32, 0.03, [0.55, 0.57, 0.6]);
    block(b, 0, -1.44, 0, 0.08, 0.06, 0.05, [0.45, 0.47, 0.5]);
  }
  return b;
}

/**
 * The axe or the pickaxe held in the right fist (in the arm's space: the arm hangs along -y, the
 * fist at 0.61 down): the handle goes on along the arm, the head faces the way it swings (-z).
 */
export function handToolGeometry(kind: 'axe' | 'pickaxe'): BufferGeometry {
  const b = new Builder();
  const steel: RGB = [0.62, 0.64, 0.68];
  if (kind === 'axe') {
    beam(b, V(0, -0.5, 0), V(0, -1.3, 0), 0.028, WOOD);
    block(b, 0, -1.22, -0.06, 0.05, 0.15, 0.15, steel);
    block(b, 0, -1.22, -0.15, 0.03, 0.22, 0.04, [0.88, 0.9, 0.93]);
  } else {
    beam(b, V(0, -0.5, 0), V(0, -1.32, 0), 0.028, WOOD);
    b.tube([V(0, -1.28, 0), V(0, -1.2, -0.22), V(0, -1.04, -0.36)], 0.045, 0.01, 5, steel, 0.85);
    b.tube([V(0, -1.28, 0), V(0, -1.22, 0.16), V(0, -1.12, 0.24)], 0.04, 0.012, 5, steel, 0.85);
  }
  return b.geometry(true);
}

function thigh(): Builder {
  const b = new Builder();
  lathe(
    b,
    V(0, -THIGH - 0.04, 0),
    [
      [0, 0.09],
      [THIGH, 0.115],
      [THIGH + 0.06, 0.1],
    ],
    10,
    TROUSERS,
  );
  return b;
}

function shin(): Builder {
  const b = new Builder();
  const len = HIP_Y - THIGH;
  lathe(
    b,
    V(0, -len + 0.18, 0),
    [
      [0, 0.085],
      [len - 0.16, 0.095],
    ],
    10,
    TROUSERS,
  );
  // The boot: a cuff, the leg of the boot and the foot with its toe forward.
  lathe(
    b,
    V(0, -len + 0.02, 0),
    [
      [0, 0.095],
      [0.2, 0.095],
      [0.23, 0.11],
    ],
    10,
    BOOT,
  );
  ball(b, V(0, -len + 0.06, 0.06), 0.1, 0.07, 0.16, BOOT, 10);
  block(b, 0, -len + 0.012, 0.05, 0.19, 0.025, 0.32, mix(BOOT, DARK, 0.5));
  return b;
}

export interface HeroRig {
  root: Group;
  hips: Group;
  neck: Group;
  armL: Group;
  armR: Group;
  legL: Group;
  legR: Group;
  kneeL: Group;
  kneeR: Group;
}

/** The parts' geometries for one look (shared by every hero that wears it). */
export interface HeroParts {
  torso: BufferGeometry;
  head: BufferGeometry;
  armL: BufferGeometry;
  armR: BufferGeometry;
  thigh: BufferGeometry;
  shin: BufferGeometry;
  dispose: () => void;
}

export function heroParts(look: HeroLook, tool: Tool, withRifle = true): HeroParts {
  const parts = {
    torso: torso(look, withRifle).geometry(true),
    head: head(look).geometry(true),
    armL: arm(look, 'none', false).geometry(true),
    armR: arm(look, tool, true).geometry(true),
    thigh: thigh().geometry(true),
    shin: shin().geometry(true),
  };
  return {
    ...parts,
    dispose: () => {
      for (const g of Object.values(parts)) g.dispose();
    },
  };
}

/** A hero on its joints, standing straight with the feet at the group's origin. */
export function heroRig(p: HeroParts, mat: Material): HeroRig {
  const root = new Group();
  const hips = new Group();
  hips.position.y = HIP_Y;
  root.add(hips);
  hips.add(new Mesh(p.torso, mat));
  const neck = new Group();
  neck.position.y = NECK_Y;
  neck.add(new Mesh(p.head, mat));
  hips.add(neck);
  const armL = new Group();
  armL.position.set(-SHOULDER[0], SHOULDER[1], 0);
  armL.add(new Mesh(p.armL, mat));
  const armR = new Group();
  armR.position.set(SHOULDER[0], SHOULDER[1], 0);
  armR.add(new Mesh(p.armR, mat));
  hips.add(armL, armR);
  const leg = (s: number) => {
    const hip = new Group();
    hip.position.set(s * 0.15, HIP_Y, 0);
    hip.add(new Mesh(p.thigh, mat));
    const knee = new Group();
    knee.position.y = -THIGH;
    knee.add(new Mesh(p.shin, mat));
    hip.add(knee);
    root.add(hip);
    return { hip, knee };
  };
  const l = leg(-1);
  const r = leg(1);
  return { root, hips, neck, armL, armR, legL: l.hip, legR: r.hip, kneeL: l.knee, kneeR: r.knee };
}

export interface HeroPose {
  /** Lift of the whole body (a bob or a jump). */
  y?: number;
  /** Lean forward (radians) and turn of the upper body. */
  lean?: number;
  twist?: number;
  /** Head: nod down (+) and turn. */
  nod?: number;
  look?: number;
  /** Hips: swing forward (-) or back (+); knees bend (+). */
  legL?: number;
  legR?: number;
  kneeL?: number;
  kneeR?: number;
  /** Legs apart (radians, out to the sides). */
  spread?: number;
  /** Arms: forward (-) or back (+), and out to the side (+ up and out). */
  armL?: number;
  armR?: number;
  outL?: number;
  outR?: number;
}

export function poseHero(r: HeroRig, p: HeroPose) {
  r.hips.position.y = HIP_Y + (p.y ?? 0);
  r.hips.rotation.set(p.lean ?? 0, p.twist ?? 0, 0);
  r.neck.rotation.set(p.nod ?? 0, p.look ?? 0, 0);
  for (const [g, k, s] of [
    [r.legL, r.kneeL, -1],
    [r.legR, r.kneeR, 1],
  ] as const) {
    g.position.y = HIP_Y + (p.y ?? 0);
    g.rotation.set(s < 0 ? (p.legL ?? 0) : (p.legR ?? 0), 0, s * (p.spread ?? 0));
    k.rotation.x = s < 0 ? (p.kneeL ?? 0) : (p.kneeR ?? 0);
  }
  r.armL.rotation.set(p.armL ?? 0, 0, -(p.outL ?? 0.08));
  r.armR.rotation.set(p.armR ?? 0, 0, p.outR ?? 0.08);
}

/** Walking or running, at a phase of the stride (radians); 0..1 how much it runs. */
export function stride(phase: number, run: number): HeroPose {
  const s = Math.sin(phase);
  const swing = 0.45 + 0.4 * run;
  const lift = (x: number) => Math.max(0, x);
  return {
    y: Math.abs(Math.cos(phase)) * (0.03 + 0.07 * run) - 0.02 * run,
    lean: 0.05 + 0.22 * run,
    legL: -s * swing,
    legR: s * swing,
    kneeL: 0.15 + lift(Math.sin(phase + 1.6)) * (0.6 + 0.7 * run),
    kneeR: 0.15 + lift(Math.sin(phase + 1.6 + Math.PI)) * (0.6 + 0.7 * run),
    armL: s * (0.5 + 0.5 * run),
    armR: -s * (0.5 + 0.5 * run),
    outL: 0.1,
    outR: 0.1,
    nod: -0.05 * run,
  };
}

/**
 * Sitting astride: legs forward and apart round the back (`width`: half of it, metres), knees
 * down, hands forward on the reins. `low` 1: lying forward along a flyer's neck, the legs back.
 */
export function seated(t: number, width = 0.25, low = 0): HeroPose {
  const bob = Math.sin(t) * 0.02 * (1 - low * 0.5);
  // The thighs go out over the flanks: the wider the back, the farther apart.
  const spread = Math.min(1.05, Math.max(0.3, Math.atan2(width - 0.06, 0.42)));
  return {
    y: bob - 0.06 * low,
    lean: 0.08 + 0.75 * low,
    legL: -1.25 + 0.55 * low,
    legR: -1.25 + 0.55 * low,
    kneeL: 1.35 + 0.35 * low,
    kneeR: 1.35 + 0.35 * low,
    spread,
    armL: -0.75 - 0.55 * low,
    armR: -0.75 - 0.55 * low,
    outL: -0.05,
    outR: -0.05,
    nod: -0.05 - 0.45 * low,
  };
}
