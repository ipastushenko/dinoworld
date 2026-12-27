/**
 * Bushes, ground plants, fungi and fallen wood, built from a seed. Bushes are about 1–1.5 m;
 * small things (mushrooms, little ferns, leaves) are a few tens of centimetres.
 */
import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';

import { blob, build, leaf, lumpy, range, stem, vary, type Part, type Rng } from './geo';

/**
 * A loose, low shrub (not a ball): a few small flattened clumps of leaves at different heights
 * with gaps between them, and leafy sprigs sticking out. Dark inside and below, lighter on top;
 * a muted green. Now and then a few berries.
 */
export function shrub(rng: Rng, palette = '#55803a') {
  const parts: Part[] = [];
  const spread = range(rng, 0.5, 0.85);
  const tall = range(rng, 0.45, 0.85);
  const n = 4 + Math.floor(rng.next() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + range(rng, -0.4, 0.4);
    const d = i === 0 ? range(rng, 0, 0.12) : spread * range(rng, 0.45, 1);
    const r = range(rng, 0.2, 0.36) * (i === 0 ? 1.25 : 1);
    parts.push({
      g: blob(rng, r, 0, range(rng, 0.55, 0.8)).translate(
        Math.sin(a) * d,
        (i === 0 ? tall : range(rng, 0.25, tall)) * 0.8,
        Math.cos(a) * d,
      ),
      color: vary(rng, palette, 0.12),
    });
  }
  // Sprigs: leaves on thin twigs, leaning out (the outline is ragged, not round).
  const sprigs = 5 + Math.floor(rng.next() * 4);
  for (let i = 0; i < sprigs; i++) {
    const a = rng.next() * Math.PI * 2;
    parts.push({
      g: leaf(range(rng, 0.35, 0.6), 0.14, 4)
        .rotateX(-range(rng, 0.5, 1.1))
        .rotateY(a)
        .translate(Math.sin(a) * spread * 0.5, range(rng, 0.2, tall), Math.cos(a) * spread * 0.5),
      color: vary(rng, palette, 0.15),
    });
  }
  if (rng.next() < 0.3) {
    const berry = new Color(rng.next() < 0.5 ? '#b8323a' : '#3a3a8a');
    for (let i = 0; i < 6; i++) {
      const a = rng.next() * Math.PI * 2;
      parts.push({
        g: new IcosahedronGeometry(0.05, 0).translate(
          Math.sin(a) * spread * 0.7,
          range(rng, 0.25, tall),
          Math.cos(a) * spread * 0.7,
        ),
        color: berry,
      });
    }
  }
  return build(parts, 0.45, tall);
}

/** A dry, thorny bush of dry lands and stony slopes: bare twigs and a few dusty leaves. */
export function dryBush(rng: Rng) {
  const parts: Part[] = [];
  const wood = vary(rng, '#8a7458', 0.1);
  const n = 5 + Math.floor(rng.next() * 4);
  const h = range(rng, 0.5, 0.9);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.next() * 0.5;
    const lean = range(rng, 0.25, 0.6);
    for (const g of stem(h * range(rng, 0.7, 1.1), 0.025, 0.01, 2, 3, (t) => [
      Math.sin(a) * lean * t,
      Math.cos(a) * lean * t,
    ]))
      parts.push({ g, color: wood });
    if (rng.next() < 0.6)
      parts.push({
        g: blob(rng, range(rng, 0.08, 0.14), 0, 0.7).translate(
          Math.sin(a) * lean * 0.8,
          h * 0.8,
          Math.cos(a) * lean * 0.8,
        ),
        color: vary(rng, '#8a8a52', 0.1),
      });
  }
  return build(parts, 0.2, h);
}

/** A fern: fronds from the middle, upright or spread flat. */
export function fern(rng: Rng, size = 1, hex = '#3f8a2c') {
  const parts: Part[] = [];
  const n = 6 + Math.floor(rng.next() * 6);
  const up = range(rng, 0.35, 0.9);
  const green = vary(rng, hex, 0.1);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.next() * 0.4;
    parts.push({
      g: leaf(range(rng, 0.8, 1.2) * size, 0.22 * size, 4)
        .rotateX(-up + range(rng, -0.15, 0.15))
        .rotateY(a),
      color: green,
    });
  }
  return build(parts, 0.35, 0.6 * size);
}

/** Horsetails: a clump of upright jointed stems (dark rings at the joints). */
export function horsetail(rng: Rng, size = 1) {
  const parts: Part[] = [];
  const n = 5 + Math.floor(rng.next() * 6);
  const green = vary(rng, '#6a9a3a', 0.08);
  const ring = new Color('#2f3f22');
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = range(rng, 0, 0.35) * size;
    const h = range(rng, 0.8, 1.6) * size;
    const lean = range(rng, -0.12, 0.12);
    for (const g of stem(h, 0.035 * size, 0.02 * size, 1, 5, (t) => [lean * t, lean * t * 0.5]))
      parts.push({
        g: g.translate(Math.sin(a) * d, 0, Math.cos(a) * d),
        color: (_x, y) =>
          Math.floor(y / (0.18 * size)) % 2 === 0 && (y / (0.18 * size)) % 1 < 0.12 ? ring : green,
      });
  }
  return build(parts, 0.2, 1.4 * size);
}

/** Mushrooms: a cluster of caps (red with white dots, brown, pale), small. */
/** The cap of a mushroom that glows at night. */
export const GLOW_CAP = '#3fe0d0';

export function mushrooms(rng: Rng) {
  // Kind 3 has a cap that glows at night (flora material: the GLOW_CAP colour).
  const kind = Math.floor(rng.next() * 4);
  const cap = new Color(['#c8322a', '#8a5a32', '#e8dcc0', GLOW_CAP][kind] ?? '#8a5a32');
  const dot = new Color('#fff7ea');
  const parts: Part[] = [];
  const n = 1 + Math.floor(rng.next() * 4);
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = i === 0 ? 0 : range(rng, 0.06, 0.16);
    const h = range(rng, 0.08, 0.2);
    const r = range(rng, 0.06, 0.12);
    const x = Math.sin(a) * d;
    const z = Math.cos(a) * d;
    parts.push({
      g: new CylinderGeometry(r * 0.3, r * 0.4, h, 4, 1, true).translate(x, h / 2, z),
      color: new Color('#efe6d2'),
    });
    parts.push({
      g: new SphereGeometry(r, 5, 2, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1, 0.7, 1)
        .translate(x, h, z),
      color:
        kind === 0
          ? (px, py, pz) => ((px * 37 + pz * 53) % 0.05 < 0.012 && py > h + r * 0.3 ? dot : cap)
          : cap,
    });
  }
  return build(parts, 0, 1);
}

/** Moss: soft green cushions on the ground or on a stone. */
export function moss(rng: Rng) {
  const parts: Part[] = [];
  for (let i = 0; i < 3; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = range(rng, 0, 0.25);
    parts.push({
      g: lumpy(new IcosahedronGeometry(range(rng, 0.15, 0.3), 0), rng, 0.25)
        .scale(1, 0.35, 1)
        .translate(Math.sin(a) * d, 0.02, Math.cos(a) * d),
      color: vary(rng, '#5a8a30', 0.12),
    });
  }
  return build(parts, 0.2, 0.2);
}

/** Fallen leaves: a few flat leaves on the ground (green, brown or ginkgo-gold). */
export function leaves(rng: Rng) {
  const hex = ['#9a7a3a', '#d9b03a', '#6a8a3a', '#a85a2a'][Math.floor(rng.next() * 4)] ?? '#9a7a3a';
  const parts: Part[] = [];
  for (let i = 0; i < 6; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = range(rng, 0, 0.35);
    parts.push({
      g: leaf(range(rng, 0.12, 0.2), 0.1, 4)
        .rotateY(rng.next() * 6.3)
        .translate(Math.sin(a) * d, 0.02, Math.cos(a) * d),
      color: vary(rng, hex, 0.12),
    });
  }
  return build(parts, 0, 1);
}

/** Clover and low herbs: a handful of tiny round leaves. */
export function clover(rng: Rng) {
  const parts: Part[] = [];
  const green = vary(rng, '#5faa3a', 0.1);
  for (let i = 0; i < 5; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = range(rng, 0, 0.2);
    for (let k = 0; k < 3; k++)
      parts.push({
        g: new SphereGeometry(0.05, 4, 2)
          .scale(1, 0.25, 1)
          .translate(
            Math.sin(a) * d + Math.sin(k * 2.1) * 0.04,
            0.08,
            Math.cos(a) * d + Math.cos(k * 2.1) * 0.04,
          ),
        color: green,
      });
  }
  return build(parts, 0, 1);
}

/** Grey tufts that grow in volcanic ash. */
export function ashTuft(rng: Rng) {
  const parts: Part[] = [];
  const n = 5 + Math.floor(rng.next() * 4);
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    parts.push({
      g: new ConeGeometry(0.03, range(rng, 0.2, 0.4), 3)
        .translate(0, 0.12, 0)
        .rotateZ(range(rng, -0.4, 0.4))
        .rotateY(a),
      color: vary(rng, '#8a8a70', 0.1),
    });
  }
  return build(parts, 0.3, 0.3);
}

/** Water lilies: round pads on the water, some with a flower. */
export function lily(rng: Rng) {
  const parts: Part[] = [];
  const n = 2 + Math.floor(rng.next() * 3);
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = i === 0 ? 0 : range(rng, 0.4, 0.8);
    const r = range(rng, 0.25, 0.4);
    // A pad with a notch (a circle missing a slice).
    parts.push({
      g: new CylinderGeometry(r, r, 0.02, 9, 1, false, 0.3, Math.PI * 2 - 0.3)
        .rotateY(rng.next() * 6.3)
        .translate(Math.sin(a) * d, 0.02, Math.cos(a) * d),
      color: vary(rng, '#3f8a3a', 0.1),
    });
  }
  if (rng.next() < 0.6)
    parts.push({
      g: new ConeGeometry(0.12, 0.14, 6).translate(0, 0.08, 0),
      color: new Color(rng.next() < 0.5 ? '#f7f0f4' : '#f3a6c8'),
    });
  return build(parts, 0, 1);
}

/** A fallen log with moss on top, or a stump. */
export function log(rng: Rng) {
  const len = range(rng, 2.5, 4.5);
  const r = range(rng, 0.22, 0.38);
  const bark = vary(rng, '#5c4632', 0.08);
  const mossy = new Color('#5a8a30');
  const parts: Part[] = [
    {
      g: new CylinderGeometry(r, r * 1.1, len, 8).rotateZ(Math.PI / 2).translate(0, r * 0.8, 0),
      color: (_x, y) => (y > r * 1.45 ? mossy : bark),
    },
  ];
  // A broken branch or two.
  for (let i = 0; i < 2; i++)
    parts.push({
      g: new CylinderGeometry(0.05, 0.08, range(rng, 0.5, 0.9), 5)
        .translate(0, 0.35, 0)
        .rotateZ(range(rng, -0.8, 0.8))
        .translate(range(rng, -len / 3, len / 3), r * 1.4, 0),
      color: bark,
    });
  return build(parts, 0.25, r * 2);
}

export function stump(rng: Rng) {
  const r = range(rng, 0.3, 0.5);
  const h = range(rng, 0.4, 0.9);
  const bark = vary(rng, '#5c4632', 0.08);
  const inside = new Color('#b8925a');
  const parts: Part[] = [
    {
      g: new CylinderGeometry(r, r * 1.3, h, 8).translate(0, h / 2, 0),
      color: (_x, y) => (y > h - 0.01 ? inside : bark),
    },
  ];
  // Roots spreading over the ground.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng.next();
    parts.push({
      g: new ConeGeometry(0.12, 0.8, 4)
        .rotateZ(Math.PI / 2 - 0.2)
        .rotateY(a)
        .translate(Math.sin(a) * r, 0.08, Math.cos(a) * r),
      color: bark,
    });
  }
  return build(parts, 0.3, h);
}

/** Prototaxites: a giant fungus of the ancient world, a tall grey-brown pillar. */
export function prototaxites(rng: Rng) {
  const h = range(rng, 3.5, 6.5);
  const parts: Part[] = stem(h, range(rng, 0.35, 0.5), range(rng, 0.25, 0.4), 3, 8, (t) => [
    range(rng, -0.2, 0.2) * t,
    range(rng, -0.2, 0.2) * t,
  ]).map((g) => ({
    g,
    color: (_x: number, y: number) =>
      Math.floor(y * 2.5) % 2 === 0 ? new Color('#9a8f7e') : new Color('#8a7f6e'),
  }));
  parts.push({
    g: new SphereGeometry(0.4, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h, 0),
    color: new Color('#a89a86'),
  });
  return build(parts, 0.25, h);
}

/** An ammonite (a spiral shell, turned to stone). */
export function ammonite(rng: Rng) {
  const parts: Part[] = [];
  const stone = vary(rng, '#b8a888', 0.08);
  let r = range(rng, 0.11, 0.2);
  const turns = 3 + Math.floor(rng.next() * 2);
  for (let i = 0; i < turns; i++) {
    parts.push({
      g: new TorusGeometry(r, r * 0.32, 3, 6)
        .rotateX(Math.PI / 2 - 0.25)
        .translate(r * 0.3, 0.06, 0),
      color: stone,
    });
    r *= 0.62;
  }
  return build(parts, 0.1, 0.1);
}

/** A drop of amber with something tiny inside. */
export function amber(rng: Rng) {
  return build(
    [
      {
        g: lumpy(new IcosahedronGeometry(range(rng, 0.07, 0.11), 1), rng, 0.2)
          .scale(1, 0.7, 1)
          .translate(0, 0.05, 0),
        color: new Color('#e89a1a'),
      },
      { g: new IcosahedronGeometry(0.02, 0).translate(0, 0.06, 0), color: new Color('#3a2a1a') },
    ],
    0,
    1,
  );
}

/** A pine cone. */
export function cone(rng: Rng) {
  return build(
    [
      {
        g: new ConeGeometry(range(rng, 0.05, 0.08), 0.18, 6)
          .rotateZ(Math.PI / 2)
          .translate(0, 0.05, 0),
        color: vary(rng, '#6a4a2a', 0.1),
      },
    ],
    0,
    1,
  );
}
