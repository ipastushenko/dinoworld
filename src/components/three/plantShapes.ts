/**
 * Plants and stones of the jungle, the rocks and the desert, each one merged geometry drawn
 * in instances (see DecorView). Sizes are for scale 1; each decor has its own size and turn.
 */
import {
  BoxGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  TetrahedronGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function merged(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeVertexNormals();
  return g;
}

const around = (n: number, make: (k: number, a: number) => BufferGeometry[]) =>
  Array.from({ length: n }, (_, k) => make(k, (k / n) * Math.PI * 2)).flat();

/** A fern: flat fronds bending out of the middle. */
export const FERN = merged(
  around(7, (k, a) => [
    new ConeGeometry(0.16, 1.2 + (k % 3) * 0.15, 3)
      .scale(1, 1, 0.2)
      .translate(0, 0.6, 0)
      .rotateZ(-0.95 - (k % 2) * 0.2)
      .rotateY(a),
  ]),
);

/** Big jungle leaves on short stems. */
export const BIG_LEAF = merged(
  around(4, (k, a) => {
    const lean = 0.35 + (k % 2) * 0.25;
    return [
      new CylinderGeometry(0.03, 0.04, 0.7, 4)
        .translate(0, 0.35, 0)
        .rotateZ(-lean * 0.6)
        .rotateY(a),
      new SphereGeometry(0.7, 7, 4)
        .scale(0.45, 0.06, 1)
        .rotateX(-lean)
        .translate(0, 0.75, 0.55)
        .rotateY(a),
    ];
  }),
);

/** A jungle flower: stem and leaves (green) and its bloom (coloured, drawn apart). */
export const FLOWER_STEM = merged([
  new CylinderGeometry(0.025, 0.03, 0.8, 4).translate(0, 0.4, 0),
  new SphereGeometry(0.22, 5, 3).scale(1, 0.1, 0.45).translate(0.18, 0.3, 0),
  new SphereGeometry(0.2, 5, 3).scale(1, 0.1, 0.45).translate(-0.16, 0.45, 0),
]);
export const FLOWER_BLOOM = merged([
  ...around(5, (_, a) => [
    new SphereGeometry(0.13, 5, 3).scale(1, 0.35, 0.6).translate(0.14, 0.82, 0).rotateY(a),
  ]),
  new SphereGeometry(0.07, 5, 4).translate(0, 0.84, 0),
]);

/** A liana: strands hanging from a tree's crown down along the trunk, with leaves. */
export const LIANA = merged(
  around(4, (k, a) => {
    const r = 0.75 + (k % 2) * 0.25;
    const top = 2.9 - k * 0.2;
    const parts: BufferGeometry[] = [];
    let y = top;
    let x = r;
    for (let i = 0; i < 4; i++) {
      const len = 0.55 + (i % 2) * 0.1;
      const dx = i % 2 === 0 ? 0.08 : -0.06;
      parts.push(
        new CylinderGeometry(0.045, 0.045, len, 4)
          .rotateZ(dx * 2)
          .translate(x + dx / 2, y - len / 2, 0),
        new TetrahedronGeometry(0.17).scale(1, 0.5, 1).translate(x + dx + 0.06, y - len, 0.05),
      );
      y -= len;
      x += dx;
    }
    return parts.map((g) => g.rotateY(a));
  }),
);

/** A group of round boulders. */
export const BOULDERS = merged([
  // Flat, turned this way and that, half in the ground: broken stone, not round lumps.
  new DodecahedronGeometry(0.75, 0).rotateY(0.7).scale(1.2, 0.5, 0.9).translate(0, 0.18, 0),
  new DodecahedronGeometry(0.5, 0).rotateZ(0.4).scale(1, 0.55, 1.2).translate(0.95, 0.1, 0.35),
  new DodecahedronGeometry(0.38, 0).rotateX(0.5).scale(1.1, 0.5, 0.8).translate(-0.75, 0.07, 0.5),
  new DodecahedronGeometry(0.28, 0).rotateY(1.2).scale(1, 0.6, 1).translate(0.3, 0.06, -0.85),
]);

/** Scree: small stones spilled on the ground. */
export const SCREE = merged(
  around(9, (k, a) => {
    const r = 0.3 + ((k * 37) % 10) / 10;
    const size = 0.1 + ((k * 13) % 7) / 50;
    return [
      new DodecahedronGeometry(size, 0)
        .scale(1, 0.6, 1)
        .translate(Math.cos(a * 2.3) * r, size * 0.4, Math.sin(a * 2.3) * r),
    ];
  }),
);

/** A cushion of moss on the ground. */
export const MOSS = merged([
  new CircleGeometry(0.9, 9)
    .scale(1, 0.7, 1)
    .rotateX(-Math.PI / 2)
    .translate(0, 0.05, 0),
  new SphereGeometry(0.35, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(1, 0.35, 1)
    .translate(0.3, 0.02, 0.1),
  new SphereGeometry(0.28, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(1, 0.35, 1)
    .translate(-0.35, 0.02, -0.15),
]);

/** Little mountain flowers: green stems (one shape) and their blooms (another). */
export const ALPINE_STEMS = merged(
  around(5, (k, a) => [
    new CylinderGeometry(0.015, 0.02, 0.3, 3).translate(0.15 + (k % 2) * 0.12, 0.15, 0).rotateY(a),
  ]),
);
export const ALPINE_BLOOMS = merged(
  around(5, (k, a) => [
    new IcosahedronGeometry(0.06, 0)
      .scale(1, 0.6, 1)
      .translate(0.15 + (k % 2) * 0.12, 0.31, 0)
      .rotateY(a),
  ]),
);

/** A dry desert bush: bare forked twigs. */
export const DRY_BUSH = merged(
  around(7, (k, a) => {
    const lean = 0.45 + (k % 3) * 0.2;
    const len = 0.6 + (k % 2) * 0.25;
    return [
      new CylinderGeometry(0.015, 0.03, len, 3)
        .translate(0, len / 2, 0)
        .rotateZ(-lean)
        .rotateY(a),
      new CylinderGeometry(0.01, 0.015, len * 0.5, 3)
        .translate(0, len * 0.25, 0)
        .rotateZ(-lean - 0.5)
        .translate(Math.sin(lean) * len * 0.6, Math.cos(lean) * len * 0.6, 0)
        .rotateY(a + 0.3),
    ];
  }),
);

/** A tumbleweed: a ball of thin twigs (it rolls with the wind). */
export const TUMBLEWEED = merged(
  around(6, (k, a) => [
    new TorusGeometry(0.45 - (k % 2) * 0.06, 0.018, 3, 12).rotateX(a).rotateY(a * 1.7 + k),
  ]),
);

/** Ripples in the sand: long low waves side by side. */
export const RIPPLE = merged(
  [-0.9, -0.45, 0, 0.45, 0.9].map((z, k) =>
    new BoxGeometry(2.6 - Math.abs(z) * 0.8, 0.06, 0.14)
      .rotateY(Math.sin(k * 1.3) * 0.08)
      .translate(Math.sin(k) * 0.2, 0.02, z),
  ),
);
