/**
 * Ancient trees, built from a seed: each family gives as many different trees as there are
 * variants. All stand on y = 0 and are about 5–7 m tall at scale 1, like the old trees.
 * `detail` 1 is the cheap shape for far away (the same silhouette with fewer faces).
 */
import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  type BufferGeometry,
} from 'three';

import { blob, build, leaf, range, stem, vary, type Part, type Rng } from './geo';

const BARK = '#6b4a2b';
const RED_BARK = '#8a4a32';
const GREY_BARK = '#7d7468';

const trunk = (rng: Rng, h: number, r0: number, r1: number, hex: string, lean = 0.25): Part[] => {
  const bx = range(rng, -lean, lean);
  const bz = range(rng, -lean, lean);
  const color = vary(rng, hex, 0.06);
  return stem(h, r0, r1, 3, 6, (t) => [bx * t * t, bz * t * t]).map((g) => ({ g, color }));
};

/** Leafy tree: a crown of 3–6 lumpy blobs over a bent trunk. */
export function broadleaf(rng: Rng, detail: 0 | 1, palette = ['#5aa83c', '#4f9a3a', '#6fb83f']) {
  const h = range(rng, 2.2, 3.2);
  const parts = trunk(rng, h + 0.6, 0.24, 0.12, BARK);
  const n = 3 + Math.floor(rng.next() * 4);
  const spread = range(rng, 0.7, 1.2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.next();
    const r = i === 0 ? range(rng, 1.1, 1.5) : range(rng, 0.7, 1.1);
    const d = i === 0 ? 0 : spread * range(rng, 0.5, 1);
    const g = blob(rng, r, detail === 0 ? 1 : 0).translate(
      Math.sin(a) * d,
      h + range(rng, 0.2, 1.2) + (i === 0 ? 0.4 : 0),
      Math.cos(a) * d,
    );
    parts.push({ g, color: vary(rng, palette[i % palette.length] ?? '#5aa83c', 0.1) });
  }
  return build(parts, 0.3, h + 2.5);
}

/** A fir or spruce: tiers of needles, slim or wide. */
export function conifer(rng: Rng, detail: 0 | 1, snowy = false) {
  const tiers = 3 + Math.floor(rng.next() * 3);
  const h = range(rng, 4.2, 6);
  const width = range(rng, 1.0, 1.5);
  const parts = trunk(rng, h * 0.5, 0.2, 0.1, BARK, 0.05);
  const sides = detail === 0 ? 8 : 6;
  const green = vary(rng, '#2f7a3b', 0.1);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const r = width * (1 - t * 0.75);
    const th = (h / tiers) * 1.5;
    const g = new ConeGeometry(r, th, sides).translate(
      0,
      h * 0.25 + t * h * 0.75 + th / 2 - 0.3,
      0,
    );
    parts.push({
      g,
      color: snowy
        ? (_x: number, y: number) => {
            const tipY = h * 0.25 + t * h * 0.75 + th - 0.3;
            return y > tipY - th * 0.45 ? new Color('#eef4f7') : green;
          }
        : green,
    });
  }
  return build(parts, 0.3, h);
}

/** Araucaria (monkey-puzzle): a tall bare trunk with flat whorls of branches like umbrellas. */
export function araucaria(rng: Rng, detail: 0 | 1) {
  const h = range(rng, 5.5, 7.5);
  const parts = trunk(rng, h, 0.22, 0.12, GREY_BARK, 0.1);
  const whorls = 3 + Math.floor(rng.next() * 3);
  const sides = detail === 0 ? 9 : 6;
  const green = vary(rng, '#2d6a3a', 0.08);
  for (let i = 0; i < whorls; i++) {
    const t = i / whorls;
    const r = range(rng, 1.0, 1.6) * (1 - t * 0.55);
    const g = new ConeGeometry(r, 0.55, sides, 1)
      .scale(1, 0.7, 1)
      .translate(0, h * (0.55 + t * 0.42), 0);
    parts.push({ g, color: green });
  }
  return build(parts, 0.2, h);
}

/** Sequoia: a huge red trunk widening at the root and a narrow, tall crown. */
export function sequoia(rng: Rng, detail: 0 | 1) {
  const h = range(rng, 6, 7.5);
  const parts: Part[] = trunk(rng, h * 0.6, 0.5, 0.25, RED_BARK, 0.03);
  // A flare at the root.
  parts.push({
    g: new ConeGeometry(0.75, 0.9, detail === 0 ? 8 : 6).translate(0, 0.45, 0),
    color: vary(rng, RED_BARK, 0.05),
  });
  const green = vary(rng, '#3a6b3a', 0.08);
  const lumps = detail === 0 ? 4 : 2;
  for (let i = 0; i < lumps; i++) {
    const t = i / lumps;
    parts.push({
      g: new ConeGeometry(range(rng, 1.0, 1.3) * (1 - t * 0.5), h * 0.35, 7).translate(
        range(rng, -0.15, 0.15),
        h * (0.45 + t * 0.35) + h * 0.17,
        range(rng, -0.15, 0.15),
      ),
      color: green,
    });
  }
  return build(parts, 0.25, h);
}

/** Ginkgo: fan-shaped leaves in loose clusters; some trees are golden like in autumn. */
export function ginkgo(rng: Rng, detail: 0 | 1) {
  const golden = rng.next() < 0.35;
  const h = range(rng, 2.6, 3.6);
  const parts = trunk(rng, h + 0.8, 0.2, 0.1, GREY_BARK, 0.3);
  const n = detail === 0 ? 5 + Math.floor(rng.next() * 3) : 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.next();
    const d = range(rng, 0.3, 1.1);
    const y = h + range(rng, 0, 1.6);
    // A fan: a flat half-disc of leaves, tilted outwards.
    const fan = new CylinderGeometry(range(rng, 0.7, 1.0), 0.15, 0.12, detail === 0 ? 8 : 5, 1)
      .rotateX(0.4)
      .rotateY(a)
      .translate(Math.sin(a) * d, y, Math.cos(a) * d);
    parts.push({ g: fan, color: vary(rng, golden ? '#e0b53a' : '#7fb84a', 0.1) });
    if (detail === 0)
      parts.push({
        g: blob(rng, 0.55, 0).translate(Math.sin(a) * d * 0.6, y - 0.2, Math.cos(a) * d * 0.6),
        color: vary(rng, golden ? '#d9a633' : '#6aa840', 0.1),
      });
  }
  return build(parts, 0.25, h + 2);
}

/** Magnolia: one of the first flowering trees: a round crown with big white or pink flowers. */
export function magnolia(rng: Rng, detail: 0 | 1) {
  const pink = rng.next() < 0.5;
  const h = range(rng, 2.0, 2.8);
  const parts = trunk(rng, h + 0.5, 0.2, 0.1, '#5c4a3a', 0.3);
  const n = 3 + Math.floor(rng.next() * 3);
  const crown: { x: number; y: number; z: number; r: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.next();
    const d = i === 0 ? 0 : range(rng, 0.5, 0.9);
    const c = {
      x: Math.sin(a) * d,
      y: h + range(rng, 0.4, 1.2),
      z: Math.cos(a) * d,
      r: range(rng, 0.8, 1.2),
    };
    crown.push(c);
    parts.push({
      g: blob(rng, c.r, detail === 0 ? 1 : 0).translate(c.x, c.y, c.z),
      color: vary(rng, '#3f7f35', 0.08),
    });
  }
  if (detail === 0) {
    const flower = new Color(pink ? '#f3a6c8' : '#fbf4ec');
    for (let i = 0; i < 14; i++) {
      const c = crown[i % crown.length];
      if (!c) break;
      const a = rng.next() * Math.PI * 2;
      const b = range(rng, -0.3, 1.2);
      const g = new IcosahedronGeometry(range(rng, 0.13, 0.2), 0).translate(
        c.x + Math.sin(a) * Math.cos(b) * c.r,
        c.y + Math.sin(b) * c.r * 0.85,
        c.z + Math.cos(a) * Math.cos(b) * c.r,
      );
      parts.push({ g, color: flower });
    }
  }
  return build(parts, 0.25, h + 2);
}

/** Tree fern: a thin furry trunk and a crown of long arching fronds. */
export function treeFern(rng: Rng, detail: 0 | 1) {
  const h = range(rng, 2.6, 4.2);
  const parts = trunk(rng, h, 0.17, 0.13, '#4a3a2a', 0.35);
  const fronds = detail === 0 ? 9 + Math.floor(rng.next() * 4) : 6;
  const green = vary(rng, '#3f8a2c', 0.1);
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + rng.next() * 0.3;
    const len = range(rng, 1.6, 2.3);
    const g = leaf(len, range(rng, 0.35, 0.5), detail === 0 ? 6 : 4)
      .rotateX(-range(rng, -0.6, -0.1))
      .rotateY(a)
      .translate(0, h, 0);
    parts.push({ g, color: green });
  }
  return build(parts, 0.25, h);
}

/** Lepidodendron (a giant club moss): a straight scaly trunk that forks at the top. */
export function lepidodendron(rng: Rng, detail: 0 | 1) {
  const h = range(rng, 4.5, 6.5);
  const scale = (x: number, y: number, z: number) =>
    // Diamond scales: a pattern of darker spots up the trunk.
    (Math.floor(y * 4) + Math.floor((Math.atan2(x, z) + Math.PI) * 2)) % 2 === 0
      ? new Color('#6f6a4a')
      : new Color('#55523a');
  const parts: Part[] = stem(h * 0.75, 0.26, 0.2, 3, detail === 0 ? 8 : 6, () => [0, 0]).map(
    (g) => ({ g, color: scale }),
  );
  const forks = 2 + Math.floor(rng.next() * 3);
  const green = vary(rng, '#4f7a2a', 0.1);
  for (let i = 0; i < forks; i++) {
    const a = (i / forks) * Math.PI * 2 + rng.next();
    const lean = range(rng, 0.5, 0.9);
    for (const g of stem(h * 0.3, 0.15, 0.08, 2, 5, (t) => [
      Math.sin(a) * lean * t,
      Math.cos(a) * lean * t,
    ]))
      parts.push({ g: g.translate(0, h * 0.72, 0), color: new Color('#5f5a40') });
    parts.push({
      g: new ConeGeometry(0.45, 1.1, detail === 0 ? 6 : 4)
        .rotateX(Math.PI)
        .translate(Math.sin(a) * lean, h * 1.02 + 0.2, Math.cos(a) * lean),
      color: green,
    });
  }
  return build(parts, 0.2, h);
}

/** Cycad: a thick, pineapple-patterned trunk with a crown of stiff, feathery leaves. */
export function cycad(rng: Rng, detail: 0 | 1, tall = true) {
  const h = tall ? range(rng, 1.4, 2.6) : range(rng, 0.3, 0.7);
  const r = tall ? range(rng, 0.32, 0.42) : range(rng, 0.3, 0.45);
  const pine = (x: number, y: number, z: number) =>
    (Math.floor(y * 6) + Math.floor((Math.atan2(x, z) + Math.PI) * 2.5)) % 2 === 0
      ? new Color('#7a6340')
      : new Color('#5e4a30');
  const parts: Part[] = [
    {
      g: new CylinderGeometry(r * 0.85, r, h, detail === 0 ? 9 : 6).translate(0, h / 2, 0),
      color: pine,
    },
  ];
  const leaves = detail === 0 ? 10 + Math.floor(rng.next() * 5) : 7;
  const green = vary(rng, '#4a8a32', 0.1);
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + rng.next() * 0.3;
    const len = range(rng, 1.2, 1.8) * (tall ? 1 : 0.8);
    parts.push({
      g: leaf(len, 0.28, 4)
        .rotateX(-range(rng, 0.2, 0.7))
        .rotateY(a)
        .translate(0, h, 0),
      color: green,
    });
  }
  return build(parts, 0.2, h + 1);
}

export type TreeBuilder = (rng: Rng, detail: 0 | 1) => BufferGeometry;
