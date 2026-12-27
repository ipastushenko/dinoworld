/**
 * Stones, bones and crystals, built from a seed. Big rocks are about 1 m at scale 1 (like the
 * old rock); the rest has its own size. Colours are light greys: each rock gets its biome's
 * tint from its instance colour.
 */
import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';

import { build, lumpy, range, vary, type Part, type Rng } from './geo';

const STONE = '#d8d6d0';
const MOSS = new Color('#7a9a50');

/** Moss on the faces that look up (only some rocks). */
const mossTop = (rng: Rng, base: Color, top: number) =>
  rng.next() < 0.4 ? (_x: number, y: number) => (y > top ? MOSS : base) : base;

/**
 * A boulder: an angular, broken stone half sunk into the ground (not a round lump), often
 * with a smaller chip or two beside it, moss or lichen on top now and then.
 */
export function boulder(rng: Rng, detail: 0 | 1) {
  const base = vary(rng, STONE, 0.06);
  const flat = range(rng, 0.4, 0.75);
  const piece = (r: number, x: number, z: number) =>
    lumpy(new DodecahedronGeometry(r, 0), rng, 0.3)
      .rotateY(rng.next() * 6.3)
      .rotateX(range(rng, -0.2, 0.2))
      .scale(range(rng, 1, 1.4), flat, range(rng, 0.8, 1.1))
      // About a third of it lies under the ground.
      .translate(x, r * flat * 0.55, z);
  const parts: Part[] = [{ g: piece(1, 0, 0), color: mossTop(rng, base, flat * 0.8) }];
  if (detail === 0) {
    const chips = Math.floor(rng.next() * 3);
    for (let i = 0; i < chips; i++) {
      const a = rng.next() * 6.3;
      const d = range(rng, 1.1, 1.5);
      parts.push({
        g: piece(range(rng, 0.22, 0.4), Math.sin(a) * d, Math.cos(a) * d),
        color: base,
      });
    }
  }
  return build(parts, 0.3, flat * 1.2);
}

/** A slab: a flat, broken plate of stone, a little tilted. */
export function slab(rng: Rng) {
  const base = vary(rng, STONE, 0.06);
  const g = lumpy(
    new BoxGeometry(range(rng, 1.4, 2.2), range(rng, 0.25, 0.45), range(rng, 1, 1.6), 2, 1, 2),
    rng,
    0.12,
  )
    .rotateZ(range(rng, -0.15, 0.15))
    .translate(0, 0.2, 0);
  return build([{ g, color: mossTop(rng, base, 0.35) }], 0.3, 0.5);
}

/** A pillar of rock, standing up. */
export function pillar(rng: Rng) {
  const base = vary(rng, STONE, 0.06);
  const h = range(rng, 1.6, 2.6);
  const g = lumpy(
    new CylinderGeometry(range(rng, 0.3, 0.45), range(rng, 0.5, 0.7), h, 6, 2),
    rng,
    0.12,
  ).translate(0, h / 2, 0);
  return build([{ g, color: base }], 0.35, h);
}

/** Layered rock: stacked, shifted plates (old sea floor). */
export function layered(rng: Rng) {
  const parts: Part[] = [];
  const n = 3 + Math.floor(rng.next() * 3);
  let y = 0;
  for (let i = 0; i < n; i++) {
    const h = range(rng, 0.18, 0.35);
    const w = range(rng, 1.2, 1.8) * (1 - i * 0.12);
    parts.push({
      g: lumpy(new BoxGeometry(w, h, w * range(rng, 0.6, 0.9), 2, 1, 2), rng, 0.08).translate(
        range(rng, -0.15, 0.15),
        y + h / 2,
        range(rng, -0.1, 0.1),
      ),
      color: vary(rng, i % 2 === 0 ? '#d8cdb8' : '#c4b8a2', 0.05),
    });
    y += h;
  }
  return build(parts, 0.25, y);
}

/** A standing stone, old and mossy, sometimes with a ring of smaller ones (a stone circle). */
export function standingStone(rng: Rng) {
  const parts: Part[] = [];
  const ring = rng.next() < 0.4;
  const n = ring ? 5 + Math.floor(rng.next() * 3) : 1;
  const base = vary(rng, '#a8a49a', 0.05);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const d = ring ? 2.6 : 0;
    const h = ring ? range(rng, 1.2, 1.9) : range(rng, 2.2, 3.2);
    const g = lumpy(
      new BoxGeometry(range(rng, 0.5, 0.8), h, range(rng, 0.3, 0.45), 1, 3, 1),
      rng,
      0.1,
    )
      .translate(0, h / 2 - 0.1, 0)
      .rotateZ(range(rng, -0.08, 0.08))
      .rotateY(a)
      .translate(Math.sin(a) * d, 0, Math.cos(a) * d);
    parts.push({ g, color: (_x, y) => (y < 0.5 ? MOSS : base) });
  }
  return build(parts, 0.3, 3);
}

/** A rock with a fossil: a spiral shell or a fern print showing on its side. */
export function fossilRock(rng: Rng) {
  const base = vary(rng, '#c8bca4', 0.05);
  const print = new Color('#8a7a5e');
  const shell = rng.next() < 0.6;
  const parts: Part[] = [
    {
      g: lumpy(new DodecahedronGeometry(0.7, 0), rng, 0.15)
        .scale(1.2, 0.7, 1)
        .translate(0, 0.45, 0),
      color: base,
    },
  ];
  if (shell) {
    let r = 0.28;
    for (let i = 0; i < 4; i++) {
      parts.push({
        g: new TorusGeometry(r, r * 0.25, 4, 12).translate(0.08, 0.5, 0.62),
        color: print,
      });
      r *= 0.6;
    }
  } else {
    for (let i = 0; i < 6; i++)
      parts.push({
        g: new BoxGeometry(0.04, 0.4 - i * 0.04, 0.02)
          .rotateZ(0.6 - (i % 2) * 1.2)
          .translate(-0.1 + i * 0.05, 0.5, 0.64),
        color: print,
      });
  }
  return build(parts, 0.25, 1);
}

/** Old bones: ribs sticking out of the ground, a backbone, or a big skull. */
export function bones(rng: Rng) {
  const bone = vary(rng, '#ece4d0', 0.05);
  const parts: Part[] = [];
  const kind = Math.floor(rng.next() * 3);
  if (kind === 0) {
    const n = 5 + Math.floor(rng.next() * 4);
    for (let i = 0; i < n; i++)
      parts.push({
        g: new TorusGeometry(
          range(rng, 0.7, 1.1) * (1 - Math.abs(i - n / 2) / n),
          0.06,
          4,
          8,
          Math.PI,
        )
          .rotateY(Math.PI / 2)
          .translate(i * 0.35 - n * 0.17, 0, 0),
        color: bone,
      });
  } else if (kind === 1) {
    for (let i = 0; i < 9; i++)
      parts.push({
        g: new CylinderGeometry(0.12, 0.12, 0.18, 6)
          .rotateZ(Math.PI / 2)
          .translate(i * 0.24 - 1, 0.12 + Math.sin(i * 0.5) * 0.05, 0),
        color: bone,
      });
  } else {
    parts.push({
      g: new SphereGeometry(0.5, 7, 5).scale(1.4, 0.7, 0.8).translate(0, 0.3, 0),
      color: bone,
    });
    parts.push({
      g: new ConeGeometry(0.06, 0.25, 4).rotateX(Math.PI).translate(0.45, 0.05, 0.2),
      color: bone,
    });
    parts.push({
      g: new ConeGeometry(0.06, 0.25, 4).rotateX(Math.PI).translate(0.45, 0.05, -0.2),
      color: bone,
    });
    parts.push({
      g: new SphereGeometry(0.12, 5, 3).translate(0.15, 0.45, 0.33),
      color: new Color('#3a3328'),
    });
  }
  return build(parts, 0.2, 1);
}

/** Ice crystals in the snow. */
export function iceCrystals(rng: Rng) {
  const parts: Part[] = [];
  const n = 3 + Math.floor(rng.next() * 4);
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    const h = range(rng, 0.8, 2);
    parts.push({
      g: new OctahedronGeometry(0.32, 0)
        .scale(1, h / 0.64, 1)
        .rotateZ(range(rng, -0.5, 0.5))
        .rotateY(a)
        .translate(Math.sin(a) * 0.25, h * 0.35, Math.cos(a) * 0.25),
      color: vary(rng, '#bfe4f4', 0.06),
    });
  }
  return build(parts, 0.15, 1);
}

/** Cooled lava: a black crust with glowing cracks. */
export function lavaCrust(rng: Rng) {
  const crust = new Color('#2a2522');
  const glow = new Color('#ff7a2a');
  const g = lumpy(new IcosahedronGeometry(0.8, 1), rng, 0.2)
    .scale(1.3, 0.25, 1)
    .translate(0, 0.08, 0);
  return build(
    [{ g, color: (x, _y, z) => (Math.abs(Math.sin(x * 9 + z * 4)) < 0.12 ? glow : crust) }],
    0,
    1,
  );
}

/** A few pebbles, round and smooth. */
export function pebbles(rng: Rng) {
  const parts: Part[] = [];
  const n = 3 + Math.floor(rng.next() * 4);
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = range(rng, 0, 0.3);
    const r = range(rng, 0.05, 0.12);
    parts.push({
      g: new IcosahedronGeometry(r, 0)
        .scale(1.2, 0.6, 1)
        .translate(Math.sin(a) * d, r * 0.4, Math.cos(a) * d),
      color: vary(rng, ['#b8b4aa', '#8a8580', '#c8b898'][i % 3] ?? '#b8b4aa', 0.06),
    });
  }
  return build(parts, 0, 1);
}
