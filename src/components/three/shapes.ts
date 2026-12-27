import {
  BufferAttribute,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  BufferGeometry,
  IcosahedronGeometry,
  MeshLambertMaterial,
  MeshStandardMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { applySeeThrough, fadePatch, windPatch } from './seeThrough';

/** Colors each vertex by height: darker at the bottom, so shapes get soft shading. */
function shadeByHeight(
  g: BufferGeometry,
  bottom: number,
  top: number,
  dark = 0.62,
): BufferGeometry {
  const pos = g.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) - bottom) / (top - bottom)));
    const v = dark + (1 - dark) * t;
    colors[i * 3] = v;
    colors[i * 3 + 1] = v;
    colors[i * 3 + 2] = v;
  }
  g.setAttribute('color', new BufferAttribute(colors, 3));
  return g;
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeVertexNormals();
  return g;
}

// All shapes stand on y = 0, so instances are placed at ground level.
export const TRUNK = new CylinderGeometry(0.13, 0.24, 2.2, 7).translate(0, 1.1, 0);

export const PINE_CROWN = shadeByHeight(
  merged([
    new ConeGeometry(1.35, 2.2, 8).translate(0, 2.0, 0),
    new ConeGeometry(1.05, 1.9, 8).translate(0, 3.1, 0),
    new ConeGeometry(0.7, 1.6, 8).translate(0, 4.1, 0),
  ]),
  1,
  4.9,
);

export const LEAFY_CROWN = shadeByHeight(
  merged([
    new IcosahedronGeometry(1.3, 1).translate(0, 3.0, 0),
    new IcosahedronGeometry(0.95, 1).translate(0.8, 2.6, 0.3),
    new IcosahedronGeometry(0.9, 1).translate(-0.7, 2.7, -0.4),
    new IcosahedronGeometry(0.8, 1).translate(0.1, 3.8, -0.2),
  ]),
  1.8,
  4.5,
  0.55,
);

/** Simpler crowns and rocks for far away chunks. */
export const LEAFY_CROWN_FAR = shadeByHeight(
  merged([
    new IcosahedronGeometry(1.45, 0).translate(0, 3.0, 0),
    new IcosahedronGeometry(1.0, 0).translate(0.7, 2.5, 0.3),
  ]),
  1.8,
  4.5,
  0.55,
);
export const PINE_CROWN_FAR = shadeByHeight(
  merged([
    new ConeGeometry(1.35, 2.6, 6).translate(0, 2.2, 0),
    new ConeGeometry(0.9, 2.2, 6).translate(0, 3.6, 0),
  ]),
  1,
  4.9,
);
/** A palm: a bent, tall trunk with a fan of long leaves on top (one geometry, crown colour). */
export const PALM_CROWN = (() => {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const leaf = new ConeGeometry(0.28, 2.2, 4).rotateX(Math.PI / 2).scale(1, 0.25, 1);
    leaf
      .translate(0, 0, 1.05)
      .rotateX(0.35)
      .rotateY((i / 7) * Math.PI * 2);
    parts.push(leaf.translate(0, 4.1, 0));
  }
  parts.push(new IcosahedronGeometry(0.35, 0).translate(0, 4.0, 0));
  return shadeByHeight(merged(parts), 3.4, 4.4, 0.7);
})();
export const PALM_TRUNK = new CylinderGeometry(0.12, 0.2, 4.1, 6).translate(0, 2.05, 0);

/** A cactus: a column with two arms. */
export const CACTUS = shadeByHeight(
  merged([
    new CylinderGeometry(0.32, 0.36, 2.4, 8).translate(0, 1.2, 0),
    new IcosahedronGeometry(0.32, 1).translate(0, 2.4, 0),
    new CylinderGeometry(0.18, 0.18, 0.8, 6).rotateZ(Math.PI / 2).translate(0.5, 1.1, 0),
    new CylinderGeometry(0.18, 0.18, 0.9, 6).translate(0.85, 1.5, 0),
    new IcosahedronGeometry(0.18, 1).translate(0.85, 1.95, 0),
    new CylinderGeometry(0.16, 0.16, 0.6, 6).rotateZ(Math.PI / 2).translate(-0.45, 1.5, 0),
    new CylinderGeometry(0.16, 0.16, 0.6, 6).translate(-0.72, 1.8, 0),
    new IcosahedronGeometry(0.16, 1).translate(-0.72, 2.1, 0),
  ]),
  0,
  2.6,
  0.7,
);

/** Bare branches for a dead tree (on a normal trunk). */
export const DEAD_BRANCHES = shadeByHeight(
  merged([
    new CylinderGeometry(0.05, 0.1, 1.4, 5).rotateZ(0.7).translate(0.45, 2.3, 0),
    new CylinderGeometry(0.05, 0.1, 1.2, 5).rotateZ(-0.8).translate(-0.4, 2.0, 0.1),
    new CylinderGeometry(0.04, 0.08, 1.0, 5).rotateX(0.7).translate(0, 2.5, 0.35),
    new CylinderGeometry(0.04, 0.07, 0.9, 5).translate(0.05, 2.6, 0),
  ]),
  1.5,
  3,
  0.75,
);

export const ROCK = new DodecahedronGeometry(0.8, 1);
export const ROCK_FAR = new DodecahedronGeometry(0.8, 0);
export const BUSH = shadeByHeight(
  merged([
    new IcosahedronGeometry(0.7, 1).translate(0, 0.45, 0),
    new IcosahedronGeometry(0.5, 1).translate(0.45, 0.35, 0.2),
    new IcosahedronGeometry(0.5, 1).translate(-0.4, 0.38, -0.25),
  ]),
  0,
  1.1,
);
export const FLOWER = new IcosahedronGeometry(0.11, 0).translate(0, 0.28, 0);

/** A tuft of three crossed grass blades. */
export const GRASS = (() => {
  const blades: BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const blade = new ConeGeometry(0.06, 0.55 + i * 0.1, 3, 1, true).translate(
      0,
      0.27 + i * 0.05,
      0,
    );
    blade.rotateZ((i - 1) * 0.25).rotateY((i * Math.PI) / 3);
    blade.translate((i - 1) * 0.08, 0, ((i % 2) - 0.5) * 0.08);
    blades.push(blade);
  }
  return shadeByHeight(merged(blades), 0, 0.7, 0.45);
})();

/**
 * A cheap tuft for far away: three flat blades (one triangle each) instead of three cones.
 * The normals point up, so the tuft is lit like the ground under it.
 */
export const GRASS_FAR = (() => {
  const blades = 3;
  const pos: number[] = [];
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const lean = 0.12;
    const w = 0.09;
    const h = 0.5 + (i % 3) * 0.08;
    const cx = Math.cos(a);
    const sz = Math.sin(a);
    // Base across the blade's direction, tip leaning outwards.
    pos.push(-sz * w, 0, cx * w, sz * w, 0, -cx * w, cx * lean, h, sz * lean);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const up = new Float32Array(pos.length);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute('normal', new BufferAttribute(up, 3));
  return shadeByHeight(g, 0, 0.6, 0.5);
})();

/** Far grass: no wind (too far to see it) and a cheaper light model. */
export const grassFarMaterial = new MeshLambertMaterial({ vertexColors: true, side: 2 });
grassFarMaterial.onBeforeCompile = fadePatch('grass');

export const trunkMaterial = new MeshStandardMaterial({ roughness: 1 });
trunkMaterial.onBeforeCompile = applySeeThrough;

export const crownMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
crownMaterial.onBeforeCompile = windPatch(0.035);

export const rockMaterial = new MeshStandardMaterial({ flatShading: true, roughness: 1 });
export const bushMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
bushMaterial.onBeforeCompile = windPatch(0.05);
export const flowerMaterial = new MeshStandardMaterial({ roughness: 0.6 });
flowerMaterial.onBeforeCompile = windPatch(0.25, false, 'small');
export const grassMaterial = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  side: 2,
});
grassMaterial.onBeforeCompile = windPatch(0.22, true, 'grass');
