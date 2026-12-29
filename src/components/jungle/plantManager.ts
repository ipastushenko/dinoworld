import {
  Box3,
  Frustum,
  Group,
  InstancedMesh,
  Matrix4,
  Vector3,
  type BufferGeometry,
  type Camera,
} from 'three';

import type { CanopyData } from './canopy';
import { frameQueue } from './frameQueue';
import { GIANT_TREE, PLOT } from './jungleLayout';
import { setCanopy } from './jungleLight';
import { Life } from './life';
import {
  crownMid,
  crownWidth,
  STRIDE,
  treeKind,
  trunkRadius,
  type Kind,
  type PlantSet,
  type TreeKind,
} from './placement';
import { crownLook, plantMaterial, type PlantLook, type PlantMaterial } from './plantMaterial';
import {
  bananaGeometry,
  crownGeometry,
  earGeometry,
  fernGeometry,
  grassGeometry,
  lianaGeometry,
  palmGeometry,
  treeFernGeometry,
  trunkGeometry,
} from './plantShapes';
import type { WorkerJob } from './terrain.worker';
import { addCanopy, addTrunk, clearTrunks } from './trunks';

/**
 * Draws the plants: one instanced draw per shape, fed with only what is near enough and in view.
 * Plants are kept sorted by 32 m tiles; a few times a second (or after a step or a turn) the
 * tiles in range and in the camera's view are walked and their plants' ready-made matrices
 * copied into the draws. Tree crowns have four steps of detail by distance (trunks three).
 * Ranges grow ×1.35 in the air; ground cover fades as one takes off and is not drawn in flight at all.
 */
const TILE = 32;
const TILES = 64; // ±1024 m
const HALF = (TILE * TILES) / 2;

/** Who is affected how by flight: tall things are seen farther, cover vanishes. */
type Role = 'tall' | 'under' | 'cover';

interface Source {
  count: number;
  xs: Float32Array;
  zs: Float32Array;
  tileStart: Int32Array;
  tileMinY: Float32Array;
  tileMaxY: Float32Array;
  layers: Layer[];
  role: Role;
}

interface Layer {
  mesh: InstancedMesh;
  material: PlantMaterial['material'];
  mats: Float32Array;
  look: PlantMaterial['look'];
  near: number;
  far: number;
  /** The range in full flight (blended in by take-off). */
  flyNear: number;
  flyFar: number;
  /** The range now (set at each gather). */
  nowNear: number;
  nowFar: number;
  n: number;
}

export const plantInfo = { drawn: 0, gatherMs: 0, gatherMax: 0, gathers: 0 };

const tileOf = (x: number, z: number) => {
  const tx = Math.min(TILES - 1, Math.max(0, Math.floor((x + HALF) / TILE)));
  const tz = Math.min(TILES - 1, Math.max(0, Math.floor((z + HALF) / TILE)));
  return tz * TILES + tx;
};

/** A matrix (column-major) for a turn about the vertical and a scale. */
function compose(
  out: Float32Array,
  at: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  sx: number,
  sy: number,
  sz: number,
) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out[at] = c * sx;
  out[at + 1] = 0;
  out[at + 2] = -s * sx;
  out[at + 3] = 0;
  out[at + 4] = 0;
  out[at + 5] = sy;
  out[at + 6] = 0;
  out[at + 7] = 0;
  out[at + 8] = s * sz;
  out[at + 9] = 0;
  out[at + 10] = c * sz;
  out[at + 11] = 0;
  out[at + 12] = x;
  out[at + 13] = y;
  out[at + 14] = z;
  out[at + 15] = 1;
}

type Matrixer = (out: Float32Array, at: number, rec: Float32Array, i: number) => void;

interface LayerSpec {
  geometry: BufferGeometry;
  look: PlantLook;
  near: number;
  far: number;
  /** The range in full flight; by default the role's (tall farther, the rest the same). */
  flyNear?: number;
  flyFar?: number;
  matrix: Matrixer;
  order: number;
}

/** Plain plants: placed as laid out, scaled by their size. */
const plain: Matrixer = (out, at, a, i) => {
  const s = a[i + 4] ?? 1;
  compose(
    out,
    at,
    a[i] ?? 0,
    a[i + 1] ?? 0,
    a[i + 2] ?? 0,
    a[i + 3] ?? 0,
    s,
    s * (0.9 + 0.2 * ((a[i + 3] ?? 0) % 1)),
    s,
  );
};

/** How far the leaning tree's top leans, per metre of height. */
const LEAN = 0.14;

/** A tree's trunk reaches into its crown (the umbrella tree's crown sits high). */
const TRUNK_UP: Record<TreeKind, number> = { 0: 0.75, 1: 0.9, 2: 0.75 };

const trunkOf =
  (kind: TreeKind): Matrixer =>
  (out, at, a, i) => {
    const h = a[i + 5] ?? 20;
    const d = trunkRadius(h, a[i + 4] ?? 1) * 2 * (kind === 2 ? 1.15 : 1);
    const y = (a[i + 1] ?? 0) - 0.3;
    const rot = a[i + 3] ?? 0;
    compose(out, at, a[i] ?? 0, y, a[i + 2] ?? 0, rot, d, h * TRUNK_UP[kind], d);
    if (kind === 2) {
      // Leaning: the trunk's top moves sideways (a shear), the foot stays in its roots.
      const lean = h * LEAN;
      out[at + 4] = Math.cos(rot) * lean;
      out[at + 6] = -Math.sin(rot) * lean;
    }
  };

const crownOf =
  (kind: TreeKind): Matrixer =>
  (out, at, a, i) => {
    const h = a[i + 5] ?? 20;
    const s = crownWidth(h, a[i + 4] ?? 1, kind) / 2.2;
    // The leaning tree's crown sits over the top of its leaning trunk.
    const lean = kind === 2 ? h * LEAN * (crownMid(h, kind) / (h * TRUNK_UP[kind])) : 0;
    const rot = a[i + 3] ?? 0;
    compose(
      out,
      at,
      (a[i] ?? 0) + Math.cos(rot) * lean,
      (a[i + 1] ?? 0) + crownMid(h, kind),
      (a[i + 2] ?? 0) - Math.sin(rot) * lean,
      rot,
      s,
      // Some crowns tall and round, some low and wide.
      s * (0.62 + 0.45 * ((rot * 3.7) % 1)),
      s,
    );
  };

/** The trees of one kind. */
function treesOf(trees: Float32Array, kind: TreeKind): Float32Array {
  const out: number[] = [];
  for (let i = 0; i < trees.length; i += STRIDE) {
    if (treeKind(trees[i + 3] ?? 0, trees[i + 5] ?? 20) !== kind) continue;
    for (let j = 0; j < STRIDE; j++) out.push(trees[i + j] ?? 0);
  }
  return new Float32Array(out);
}

const lianaM: Matrixer = (out, at, a, i) => {
  const h = a[i + 5] ?? 20;
  compose(out, at, a[i] ?? 0, a[i + 1] ?? 0, a[i + 2] ?? 0, (a[i + 3] ?? 0) * 3.1, h, h, h);
};

function buildSource(
  rec: Float32Array,
  role: Role,
  top: (rec: Float32Array, i: number) => number,
  specs: LayerSpec[],
  group: Group,
): Source {
  const count = rec.length / STRIDE;
  // Sort by tile.
  const tiles = new Int32Array(count);
  const tileStart = new Int32Array(TILES * TILES + 1);
  for (let k = 0; k < count; k++) {
    const t = tileOf(rec[k * STRIDE] ?? 0, rec[k * STRIDE + 2] ?? 0);
    tiles[k] = t;
    tileStart[t + 1] = (tileStart[t + 1] ?? 0) + 1;
  }
  for (let t = 0; t < TILES * TILES; t++)
    tileStart[t + 1] = (tileStart[t + 1] ?? 0) + (tileStart[t] ?? 0);
  const fill = tileStart.slice(0, TILES * TILES);
  const sorted = new Int32Array(count);
  for (let k = 0; k < count; k++) {
    const t = tiles[k] ?? 0;
    sorted[fill[t] ?? 0] = k;
    fill[t] = (fill[t] ?? 0) + 1;
  }
  const xs = new Float32Array(count);
  const zs = new Float32Array(count);
  const tileMinY = new Float32Array(TILES * TILES).fill(1e9);
  const tileMaxY = new Float32Array(TILES * TILES).fill(-1e9);
  const layers: Layer[] = specs.map((spec) => {
    const pm = plantMaterial(spec.look);
    const mesh = new InstancedMesh(spec.geometry, pm.material, Math.max(1, count));
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = spec.order;
    group.add(mesh);
    return {
      mesh,
      material: pm.material,
      mats: new Float32Array(count * 16),
      look: pm.look,
      near: spec.near,
      far: spec.far,
      flyNear: spec.flyNear ?? spec.near * (role === 'tall' ? 1.35 : 1),
      flyFar: spec.flyFar ?? spec.far * (role === 'tall' ? 1.35 : 1),
      nowNear: spec.near,
      nowFar: spec.far,
      n: 0,
    };
  });
  for (let j = 0; j < count; j++) {
    const k = sorted[j] ?? 0;
    const i = k * STRIDE;
    xs[j] = rec[i] ?? 0;
    zs[j] = rec[i + 2] ?? 0;
    const t = tiles[k] ?? 0;
    const y = rec[i + 1] ?? 0;
    tileMinY[t] = Math.min(tileMinY[t] ?? 0, y - 1);
    tileMaxY[t] = Math.max(tileMaxY[t] ?? 0, y + top(rec, i));
    specs.forEach((spec, l) => {
      const layer = layers[l];
      if (layer) spec.matrix(layer.mats, j * 16, rec, i);
    });
  }
  return { count, xs, zs, tileStart, tileMinY, tileMaxY, layers, role };
}

/** Splits plants into two shape variants (every other one). */
function halves(a: Float32Array): [Float32Array, Float32Array] {
  const n = a.length / STRIDE;
  const one: number[] = [];
  const two: number[] = [];
  for (let k = 0; k < n; k++) {
    const target = k % 2 ? two : one;
    for (let j = 0; j < STRIDE; j++) target.push(a[k * STRIDE + j] ?? 0);
  }
  return [new Float32Array(one), new Float32Array(two)];
}

/** Trees near the middle that carry lianas. */
function lianaTrees(trees: Float32Array): Float32Array {
  const out: number[] = [];
  for (let i = 0; i < trees.length; i += STRIDE) {
    const x = trees[i] ?? 0;
    const z = trees[i + 2] ?? 0;
    if (x * x + z * z > 220 * 220) continue;
    if (((trees[i + 3] ?? 0) * 7.13) % 1 > 0.3) continue;
    for (let j = 0; j < STRIDE; j++) out.push(trees[i + j] ?? 0);
  }
  return new Float32Array(out);
}

const LEAVES: Omit<PlantLook, 'key'> = {
  wind: 0.12,
  windHeight: 2.5,
  flutter: 0.03,
  shrink: true,
  push: 1.8,
  doubleSide: true,
};

export class PlantManager {
  readonly group = new Group();
  private readonly sources: Source[] = [];
  private readonly frustum = new Frustum();
  private readonly box = new Box3();
  private readonly pv = new Matrix4();
  private readonly last = new Vector3(1e9, 0, 0);
  private readonly lastDir = new Vector3();
  private readonly dir = new Vector3();
  private since = 1;
  private lastAir = -1;

  constructor(p: PlantSet) {
    clearTrunks();
    addTrunk(GIANT_TREE.x, GIANT_TREE.z, GIANT_TREE.trunk + 1.6);
    addCanopy(GIANT_TREE.x, GIANT_TREE.z, 58, 22);
    for (let i = 0; i < p.tree.length; i += STRIDE) {
      const x = p.tree[i] ?? 0;
      const z = p.tree[i + 2] ?? 0;
      const h = p.tree[i + 5] ?? 20;
      const size = p.tree[i + 4] ?? 1;
      if (Math.abs(x) <= PLOT && Math.abs(z) <= PLOT) addTrunk(x, z, trunkRadius(h, size) * 1.1);
      const kind = treeKind(p.tree[i + 3] ?? 0, h);
      const w = crownWidth(h, size, kind);
      addCanopy(x, z, (p.tree[i + 1] ?? 0) + crownMid(h, kind) + w * 0.4, w * 0.4);
    }
    for (let i = 0; i < p.palm.length; i += STRIDE)
      addTrunk(p.palm[i] ?? 0, p.palm[i + 2] ?? 0, 0.3);
    for (let i = 0; i < p.treeFern.length; i += STRIDE)
      addTrunk(p.treeFern[i] ?? 0, p.treeFern[i + 2] ?? 0, 0.2);

    const g = this.group;
    const treeTop = (a: Float32Array, i: number) => (a[i + 5] ?? 20) * 1.15;
    // The crown's origin is its middle, so the sway is counted from 6 m below it: the bottom
    // (on the trunk, which stands still) barely moves, the top sways about half a metre.
    // Three kinds of tree, each with crowns in four steps of detail and trunks in three; the
    // steps hand over in bands (one dissolves as the next appears).
    for (const kind of [0, 1, 2] as const) {
      const trunkM = trunkOf(kind);
      const crownM = crownOf(kind);
      const key = (k: string) => `${k}-${kind}`;
      this.sources.push(
        buildSource(
          treesOf(p.tree, kind),
          'tall',
          treeTop,
          [
            {
              geometry: trunkGeometry(8, kind),
              look: { key: key('trunk'), wind: 0, windHeight: 1, fadeOut: 15 },
              near: 0,
              far: 120,
              matrix: trunkM,
              order: -0.6,
            },
            // Close by, rounder lobes (a smooth silhouette against the sky).
            {
              geometry: crownGeometry(7, 3, kind),
              look: { ...crownLook(key('crown-close')), fadeOut: 8 },
              near: 0,
              far: 32,
              matrix: crownM,
              order: -0.65,
            },
            {
              geometry: crownGeometry(7, 2, kind),
              look: { ...crownLook(key('crown-near')), fadeIn: 8, fadeOut: 15 },
              near: 24,
              far: 120,
              matrix: crownM,
              order: -0.6,
            },
            {
              geometry: trunkGeometry(5, kind),
              look: { key: key('trunk-mid'), wind: 0, windHeight: 1, fadeIn: 15, fadeOut: 20 },
              near: 105,
              far: 320,
              matrix: trunkM,
              order: -0.3,
            },
            {
              geometry: crownGeometry(4, 1, kind),
              look: { ...crownLook(key('crown-mid')), fadeIn: 15, fadeOut: 20 },
              near: 105,
              far: 320,
              matrix: crownM,
              order: -0.3,
            },
            {
              geometry: crownGeometry(3, 0, kind),
              look: { ...crownLook(key('crown-far')), fadeIn: 20 },
              near: 300,
              far: 900,
              matrix: crownM,
              order: -0.2,
            },
          ],
          g,
        ),
      );
    }
    this.sources.push(
      buildSource(
        lianaTrees(p.tree),
        'under',
        treeTop,
        [
          {
            geometry: lianaGeometry(3),
            look: {
              key: 'liana',
              wind: 0.25,
              windHeight: 20,
              flutter: 0.02,
              shrink: true,
              push: 1.8,
              doubleSide: true,
            },
            near: 0,
            far: 110,
            flyFar: 60,
            matrix: lianaM,
            order: -0.5,
          },
        ],
        g,
      ),
    );
    /**
     * Two variants of a kind (each half of the plants one). Undergrowth has a simpler far form
     * (fewer leaves) beyond `hand` metres; the two forms hand over in an 8 m band. In flight
     * only the far form is drawn (from `flyHand`), so no ring of plants appears under the view.
     */
    const two = (
      kind: Kind,
      role: Role,
      top: number,
      range: { far: number; hand?: number; flyHand?: number; fadeOut?: number },
      order: number,
      make: (seed: number, lod: number) => BufferGeometry,
      look: Omit<PlantLook, 'key'>,
    ) => {
      const BAND = 8;
      halves(p[kind]).forEach((part, v) => {
        const hand = range.hand;
        const flyHand = range.flyHand ?? 14;
        const fadeOut = range.fadeOut;
        const layers: LayerSpec[] =
          hand === undefined
            ? [
                {
                  geometry: make(v * 7 + 1, 0),
                  look: { ...look, key: `${kind}-${v}`, ...(fadeOut ? { fadeOut } : {}) },
                  near: 0,
                  far: range.far,
                  matrix: plain,
                  order,
                },
              ]
            : [
                {
                  geometry: make(v * 7 + 1, 0),
                  look: { ...look, shrink: false, fadeOut: BAND, key: `${kind}-${v}` },
                  near: 0,
                  far: hand + BAND,
                  flyFar: flyHand + BAND,
                  matrix: plain,
                  order,
                },
                {
                  geometry: make(v * 7 + 1, 1),
                  look: { ...look, fadeIn: BAND, key: `${kind}-${v}-far` },
                  near: hand,
                  far: range.far,
                  flyNear: flyHand,
                  matrix: plain,
                  order: order + 0.05,
                },
              ];
        this.sources.push(buildSource(part, role, () => top, layers, g));
      });
    };
    // Trees with few leaves (palms, tree ferns) only stir a little: a thin trunk swaying a
    // lot looked wrong to the family.
    two('palm', 'tall', 12, { far: 450, fadeOut: 40 }, -0.55, palmGeometry, {
      wind: 0.1,
      windHeight: 10,
      flutter: 0.05,
      doubleSide: true,
    });
    // The undergrowth reaches into the haze, so it dissolves where the haze is already thick.
    two('banana', 'under', 4, { far: 140, hand: 55 }, -0.5, bananaGeometry, LEAVES);
    two('ear', 'under', 3, { far: 130, hand: 50 }, -0.5, earGeometry, LEAVES);
    two('treeFern', 'under', 5, { far: 170, hand: 60 }, -0.5, treeFernGeometry, {
      ...LEAVES,
      wind: 0.05,
      windHeight: 4,
    });
    two('fern', 'cover', 1.5, { far: 70 }, -0.45, fernGeometry, {
      ...LEAVES,
      wind: 0.08,
      windHeight: 1,
    });
    this.sources.push(
      buildSource(
        p.grass,
        'cover',
        () => 0.6,
        [
          {
            geometry: grassGeometry(5),
            look: {
              key: 'grass',
              wind: 0.08,
              windHeight: 0.5,
              shrink: true,
              thin: true,
              push: 1.8,
              doubleSide: true,
            },
            near: 0,
            far: 55,
            matrix: plain,
            order: -0.4,
          },
        ],
        g,
      ),
    );
  }

  /** Every frame: the fade of the cover; a new gather when the view changed enough. */
  update(camera: Camera, air: number, dt: number): void {
    this.since += dt;
    camera.getWorldDirection(this.dir);
    const p = camera.position;
    const moved = (p.x - this.last.x) ** 2 + (p.z - this.last.z) ** 2 + (p.y - this.last.y) ** 2;
    const turned = this.dir.dot(this.lastDir) < 0.993;
    if (this.since > 0.25 || moved > 9 || turned || Math.abs(air - this.lastAir) > 0.04) {
      this.gather(camera, air);
    }
  }

  private gather(camera: Camera, air: number): void {
    const t0 = performance.now();
    this.since = 0;
    this.last.copy(camera.position);
    this.lastDir.copy(this.dir);
    this.lastAir = air;
    camera.updateMatrixWorld();
    this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pv);
    const cx = camera.position.x;
    const cz = camera.position.z;
    const air2 = air * air * (3 - 2 * air);
    let drawn = 0;
    for (const src of this.sources) {
      // Fade widths stretch with the tall things' range in flight.
      const band = src.role === 'tall' ? 1 + 0.35 * air2 : 1;
      const show = src.role === 'cover' ? 1 - air2 : 1;
      let reach = 0;
      for (const l of src.layers) {
        l.n = 0;
        l.nowNear = l.near + (l.flyNear - l.near) * air2;
        l.nowFar = l.far + (l.flyFar - l.far) * air2;
        l.look.value.set(l.nowFar, show, l.nowNear, band);
        reach = Math.max(reach, l.nowFar);
      }
      // A little beyond the range: plants a gather late (fast flight) are still there.
      if (show > 0.001) this.walk(src, cx, cz, reach + 10);
      for (const l of src.layers) {
        const m = l.mesh;
        m.count = l.n;
        drawn += l.n;
        if (l.n > 0) {
          m.instanceMatrix.clearUpdateRanges();
          m.instanceMatrix.addUpdateRange(0, l.n * 16);
          m.instanceMatrix.needsUpdate = true;
        }
      }
    }
    plantInfo.drawn = drawn;
    plantInfo.gathers++;
    plantInfo.gatherMs = performance.now() - t0;
    plantInfo.gatherMax = Math.max(plantInfo.gatherMax, plantInfo.gatherMs);
  }

  private walk(src: Source, cx: number, cz: number, reach: number): void {
    const t0x = Math.max(0, Math.floor((cx - reach + HALF) / TILE));
    const t1x = Math.min(TILES - 1, Math.floor((cx + reach + HALF) / TILE));
    const t0z = Math.max(0, Math.floor((cz - reach + HALF) / TILE));
    const t1z = Math.min(TILES - 1, Math.floor((cz + reach + HALF) / TILE));
    const MARGIN = 6;
    const layers = src.layers;
    for (let tz = t0z; tz <= t1z; tz++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        const t = tz * TILES + tx;
        const a = src.tileStart[t] ?? 0;
        const b = src.tileStart[t + 1] ?? 0;
        if (a === b) continue;
        const x0 = tx * TILE - HALF;
        const z0 = tz * TILE - HALF;
        const nx = Math.max(x0, Math.min(cx, x0 + TILE)) - cx;
        const nz = Math.max(z0, Math.min(cz, z0 + TILE)) - cz;
        if (nx * nx + nz * nz > reach * reach) continue;
        this.box.min.set(x0 - MARGIN, (src.tileMinY[t] ?? 0) - MARGIN, z0 - MARGIN);
        this.box.max.set(x0 + TILE + MARGIN, (src.tileMaxY[t] ?? 0) + MARGIN, z0 + TILE + MARGIN);
        if (!this.frustum.intersectsBox(this.box)) continue;
        for (let j = a; j < b; j++) {
          const dx = (src.xs[j] ?? 0) - cx;
          const dz = (src.zs[j] ?? 0) - cz;
          const d2 = dx * dx + dz * dz;
          for (const l of layers) {
            const near = l.nowNear;
            const far = l.nowFar;
            if (d2 < near * near || d2 >= far * far) continue;
            l.mesh.instanceMatrix.array.set(l.mats.subarray(j * 16, j * 16 + 16), l.n * 16);
            l.n++;
          }
        }
      }
    }
  }

  dispose(): void {
    for (const s of this.sources) {
      for (const l of s.layers) {
        l.mesh.geometry.dispose();
        l.material.dispose();
        l.mesh.dispose();
      }
    }
    clearTrunks();
  }
}

export const plantsState = { ready: false };

/** Lays the plants out in a worker, then builds the draws (on the frame queue). */
export class PlantHolder {
  readonly group = new Group();
  private manager: PlantManager | null = null;
  private life: Life | null = null;

  load(): () => void {
    plantsState.ready = false;
    const w = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ kind: 'plants'; data: PlantSet; canopy: CanopyData }>) => {
      const { data, canopy } = e.data;
      w.terminate();
      frameQueue.push(() => {
        setCanopy(canopy.data);
      });
      frameQueue.push(() => {
        this.manager = new PlantManager(data);
        this.group.add(this.manager.group);
        this.life = new Life(data, canopy.shafts);
        this.group.add(this.life.group);
        plantsState.ready = true;
      });
    };
    const job: WorkerJob = { kind: 'plants' };
    w.postMessage(job);
    return () => {
      w.terminate();
      if (this.manager) {
        this.group.remove(this.manager.group);
        this.manager.dispose();
        this.manager = null;
      }
      if (this.life) {
        this.group.remove(this.life.group);
        this.life.dispose();
        this.life = null;
      }
    };
  }

  update(camera: Camera, air: number, dt: number): void {
    this.manager?.update(camera, air, dt);
    this.life?.update(camera, air);
  }
}
