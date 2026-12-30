import { Group, Mesh, Vector3, type BufferGeometry, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { crownMid, crownWidth, trunkRadius } from '../placement';
import { crownLook, plantMaterial } from '../plantMaterial';
import { Builder, crownGeometry, trunkGeometry, type RGB } from '../plantShapes';

/** The bough's bark (the trunk's own colour, kind 0). */
const LIMB: RGB = [0.5, 0.41, 0.32];

/**
 * The trees the long-necked one eats from, built of the forest's own parts: the same bent
 * trunks and many-lobed crowns with their wind, flutter and per-tree greens, so the tree it
 * feeds on looks like every other tree in the jungle. A few draws (trunk, bough, crowns).
 */
/**
 * A feed tree of another place (a biome scene): its own leaves (shape and colour already in
 * the geometry) and program key, without the jungle's per-tree crown colours.
 */
export interface FeedStyle {
  key: string;
  crown: () => BufferGeometry;
}

function parts(
  height = 0,
  style?: FeedStyle,
): {
  bark: Material;
  leaves: Material;
  trunk: BufferGeometry;
  crown: BufferGeometry;
} {
  if (style) {
    return {
      bark: plantMaterial({ key: `${style.key}-trunk`, wind: 0, windHeight: 1 }).material,
      leaves: plantMaterial({
        ...crownLook(`${style.key}-crown`),
        windHeight: height,
        lift: 0,
        crown: false,
      }).material,
      trunk: trunkGeometry(8, 0),
      crown: style.crown(),
    };
  }
  return {
    bark: plantMaterial({ key: 'feed-trunk', wind: 0, windHeight: 1 }).material,
    // A whole tree in one piece sways from its foot (a crown alone, from its middle).
    leaves: height
      ? plantMaterial({ ...crownLook('feed-tree-crown'), windHeight: height, lift: 0 }).material
      : plantMaterial(crownLook('feed-crown')).material,
    trunk: trunkGeometry(8, 0),
    crown: crownGeometry(7, 2, 0),
  };
}

/**
 * A bough from the trunk at `(0, y0, 0)` out along +z to `(0, y1, reach)`: it leaves the trunk
 * climbing, arches over and comes down to the leaves, tapering from `r` to a third of it.
 */
function limb(m: Material, y0: number, y1: number, reach: number, r: number): Mesh {
  const b = new Builder();
  const pts: Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(
      new Vector3(
        Math.sin(t * 3) * 0.15,
        y0 + (y1 - y0) * t * t + Math.sin(Math.PI * t) * 0.9,
        reach * t,
      ),
    );
  }
  b.tube(pts, r, r * 0.35, 7, LIMB, 0.75);
  return new Mesh(b.geometry(), m);
}

/**
 * A leafy bough hanging from above, for the long-necked one to pluck at in the showcase: a
 * small crown on a limb that leaves the picture at the top. Its origin is the leaves the head
 * reaches for.
 */
export function leafBranch(size: number): Group {
  const p = parts();
  const g = new Group();
  // Two lobes of leaves, the lower one where the head reaches.
  const lobes: [number, number, number, number][] = [
    [0, 1.1, 0, 2.4],
    [-0.9, 2.6, 0.4, 1.9],
  ];
  lobes.forEach(([x, y, z, r], k) => {
    const clump = new Mesh(p.crown, p.leaves);
    clump.scale.set(r * size, r * 0.75 * size, r * size);
    clump.position.set(x * size, y * size, z * size);
    clump.rotation.y = k * 2.3;
    g.add(clump);
  });
  const bough = new Mesh(p.trunk, p.bark);
  bough.scale.set(0.3 * size, 9 * size, 0.3 * size);
  bough.rotation.z = 0.25;
  bough.position.set(0, 1.2 * size, 0);
  g.add(bough);
  return g;
}

/**
 * The long-neck's feeding tree in the jungle: a forest tree `height` tall with one low bough
 * reaching out (along +z) to `reach` metres at `low` metres up, ending in a small crown of
 * leaves it plucks. The origin is the trunk's foot. Two draws: the bark (trunk and bough) and
 * the leaves (crown and the bough's tuft), merged; the wind sways it from its foot, gently.
 */
export function feedTree(height: number, low: number, reach: number, style?: FeedStyle): Group {
  const p = parts(height, style);
  const g = new Group();
  const d = trunkRadius(height, 1) * 2;
  const trunk = new Mesh(p.trunk, p.bark);
  // The top hidden well inside the crown.
  trunk.scale.set(d, height * 0.85, d);
  trunk.position.y = -0.3;
  const s = crownWidth(height, 1) / 2.2;
  const crown = new Mesh(p.crown, p.leaves);
  crown.scale.set(s, s * 0.95, s);
  crown.position.y = crownMid(height) * 0.97;
  crown.rotation.y = 1.3;
  // The low bough, from a fork on the trunk out to the leaves the head reaches for.
  const fork = Math.min(height * 0.6, low + 2.5);
  const bough = limb(p.bark, fork, low, reach, 0.28);
  const tuft = new Mesh(p.crown, p.leaves);
  tuft.scale.set(1.6, 1.1, 1.6);
  tuft.position.set(0, low + 0.3, reach);
  tuft.rotation.y = 2.1;
  const merge = (parts: Mesh[], m: Material) => {
    const geos = parts.map((x) => {
      x.updateMatrix();
      return x.geometry.clone().applyMatrix4(x.matrix);
    });
    const one = mergeGeometries(geos);
    for (const x of geos) x.dispose();
    return new Mesh(one, m);
  };
  g.add(merge([trunk, bough], p.bark), merge([crown, tuft], p.leaves));
  bough.geometry.dispose();
  p.trunk.dispose();
  p.crown.dispose();
  return g;
}

/** Frees a tree or bough made here (geometries and materials are its own). */
export function disposeTree(t: Object3D): void {
  const seen = new Set<object>();
  t.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    for (const x of [o.geometry, o.material] as { dispose(): void }[]) {
      if (seen.has(x)) continue;
      seen.add(x);
      x.dispose();
    }
  });
}
