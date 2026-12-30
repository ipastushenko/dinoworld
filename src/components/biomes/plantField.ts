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

import {
  plantMaterial,
  type PlantLook,
  type PlantMaterial,
} from '@/components/jungle/plantMaterial';

import { STRIDE } from './scatter';

/**
 * A biome's plants on screen: one instanced draw per shape and step of detail, fed a few times a
 * second with only what is near enough and in view (32 m tiles, as in the jungle). Each kind of
 * plant has its parts (a trunk and a crown, or one tuft) and for each part a few steps of detail
 * by distance; the farthest step ends where the haze hides the plant anyway. Cover (grass,
 * flowers) is not drawn in flight. Nothing is made while it runs: the matrices are ready.
 */

/** Numbers per plant from the worker: x, y, z, turn, size. */

export interface Step {
  geometry: BufferGeometry;
  /** From and up to this distance (metres) this step is drawn. Steps may overlap: the look's
   * fadeIn / fadeOut dissolve one into the next there. `near` defaults to the last one's far. */
  near?: number;
  far: number;
  /** This step's own look on top of the part's (fades, simpler wind). */
  look?: Partial<PlantLook>;
}

export interface Part {
  look: PlantLook;
  steps: Step[];
  /** Scale of the part along each axis (size is multiplied in), and how high it sits. */
  scale?: readonly [number, number, number];
  lift?: number;
}

export interface KindDraw {
  name: string;
  parts: Part[];
  /** Cover is hidden in flight; tall things are seen farther in the air. */
  role: 'tall' | 'under' | 'cover';
}

interface Layer {
  mesh: InstancedMesh;
  mat: PlantMaterial;
  near: number;
  far: number;
  n: number;
}

interface Source {
  kind: KindDraw;
  data: Float32Array;
  /** Per tile: first plant (in the sorted data) and the count. */
  tileStart: Int32Array;
  /** Per part, per step: the layer. */
  layers: Layer[][];
  /** Ready matrices per plant per part (16 numbers each). */
  mats: Float32Array[];
}

const TILE = 32;
const TILES = 64;
const HALF = (TILE * TILES) / 2;

const tileOf = (x: number, z: number) => {
  const tx = Math.min(TILES - 1, Math.max(0, Math.floor((x + HALF) / TILE)));
  const tz = Math.min(TILES - 1, Math.max(0, Math.floor((z + HALF) / TILE)));
  return tz * TILES + tx;
};

function compose(
  out: Float32Array,
  at: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  s: readonly [number, number, number],
) {
  const c = Math.cos(yaw);
  const n = Math.sin(yaw);
  out.set([c * s[0], 0, -n * s[0], 0, 0, s[1], 0, 0, n * s[2], 0, c * s[2], 0, x, y, z, 1], at);
}

/** Sorts plants by tile, so a tile's plants lie together. */
function byTile(data: Float32Array): { data: Float32Array; tileStart: Int32Array } {
  const n = data.length / STRIDE;
  const tiles = new Int32Array(n);
  const count = new Int32Array(TILES * TILES + 1);
  for (let i = 0; i < n; i++) {
    const t = tileOf(data[i * STRIDE] ?? 0, data[i * STRIDE + 2] ?? 0);
    tiles[i] = t;
    count[t + 1] = (count[t + 1] ?? 0) + 1;
  }
  for (let t = 0; t < TILES * TILES; t++) count[t + 1] = (count[t + 1] ?? 0) + (count[t] ?? 0);
  const at = count.slice();
  const out = new Float32Array(data.length);
  for (let i = 0; i < n; i++) {
    const t = tiles[i] ?? 0;
    const k = at[t] ?? 0;
    at[t] = k + 1;
    out.set(data.subarray(i * STRIDE, i * STRIDE + STRIDE), k * STRIDE);
  }
  return { data: out, tileStart: count };
}

export const fieldInfo = { drawn: 0 };

const frustum = new Frustum();
const pv = new Matrix4();
const centre = new Vector3();

export class PlantField {
  readonly group = new Group();
  private sources: Source[] = [];
  private since = 1;
  private readonly last = new Vector3(Infinity, 0, 0);
  private lastYaw = 0;

  constructor(kinds: readonly KindDraw[], sets: Record<string, Float32Array>) {
    for (const kind of kinds) {
      const raw = sets[kind.name];
      if (!raw?.length) continue;
      const { data, tileStart } = byTile(raw);
      const n = data.length / STRIDE;
      const layers: Layer[][] = [];
      const mats: Float32Array[] = [];
      kind.parts.forEach((part) => {
        const m = new Float32Array(n * 16);
        const sc = part.scale ?? [1, 1, 1];
        const sz: [number, number, number] = [0, 0, 0];
        for (let i = 0; i < n; i++) {
          const o = i * STRIDE;
          const s = data[o + 4] ?? 1;
          sz[0] = sc[0] * s;
          sz[1] = sc[1] * s;
          sz[2] = sc[2] * s;
          compose(
            m,
            i * 16,
            data[o] ?? 0,
            (data[o + 1] ?? 0) + (part.lift ?? 0) * s,
            data[o + 2] ?? 0,
            data[o + 3] ?? 0,
            sz,
          );
        }
        mats.push(m);
        let near = 0;
        layers.push(
          part.steps.map((st, k) => {
            const mat = plantMaterial({ ...part.look, ...st.look, key: `${part.look.key}-${k}` });
            const mesh = new InstancedMesh(st.geometry, mat.material, n);
            mesh.count = 0;
            mesh.frustumCulled = false;
            this.group.add(mesh);
            const layer = { mesh, mat, near: st.near ?? near, far: st.far, n: 0 };
            near = st.far;
            return layer;
          }),
        );
      });
      this.sources.push({ kind, data, tileStart, layers, mats });
    }
  }

  /** Call every frame; it gathers again after a move or a turn, or now and then. */
  update(camera: Camera, dt: number, air: number): void {
    this.since += dt;
    const p = camera.position;
    const e = camera.matrixWorld.elements;
    const yaw = Math.atan2(e[8], e[10]);
    const moved = p.distanceToSquared(this.last) > 9 || Math.abs(yaw - this.lastYaw) > 0.12;
    if (!moved && this.since < 0.5) return;
    this.since = 0;
    this.last.copy(p);
    this.lastYaw = yaw;
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pv);
    let drawn = 0;
    for (const s of this.sources) {
      const stretch = s.kind.role === 'tall' ? 1 + 0.35 * air : 1;
      const hide = s.kind.role === 'cover' && air > 0.5;
      for (const part of s.layers) for (const l of part) l.n = 0;
      if (!hide) {
        const reach = (s.layers[0]?.at(-1)?.far ?? 0) * stretch;
        const t0x = Math.max(0, Math.floor((p.x - reach + HALF) / TILE));
        const t1x = Math.min(TILES - 1, Math.floor((p.x + reach + HALF) / TILE));
        const t0z = Math.max(0, Math.floor((p.z - reach + HALF) / TILE));
        const t1z = Math.min(TILES - 1, Math.floor((p.z + reach + HALF) / TILE));
        for (let tz = t0z; tz <= t1z; tz++) {
          for (let tx = t0x; tx <= t1x; tx++) {
            const t = tz * TILES + tx;
            const a = s.tileStart[t] ?? 0;
            const b = s.tileStart[t + 1] ?? 0;
            if (a === b) continue;
            centre.set(tx * TILE - HALF + TILE / 2, p.y, tz * TILE - HALF + TILE / 2);
            const dx = Math.max(0, Math.abs(centre.x - p.x) - TILE / 2);
            const dz = Math.max(0, Math.abs(centre.z - p.z) - TILE / 2);
            if (dx * dx + dz * dz > reach * reach) continue;
            // In view: the tile's box (generous in height) against the camera's frustum.
            if (!tileInView(tx, tz, p.y)) continue;
            for (let i = a; i < b; i++) {
              const o = i * STRIDE;
              const d = Math.hypot((s.data[o] ?? 0) - p.x, (s.data[o + 2] ?? 0) - p.z) / stretch;
              for (let k = 0; k < s.layers.length; k++) {
                const steps = s.layers[k] ?? [];
                const src = s.mats[k];
                if (!src) continue;
                for (const l of steps) {
                  if (d >= l.near && d < l.far) {
                    const dst = l.mesh.instanceMatrix.array;
                    const from = i * 16;
                    const to = l.n * 16;
                    for (let e = 0; e < 16; e++) dst[to + e] = src[from + e] ?? 0;
                    l.n++;
                  }
                }
              }
            }
          }
        }
      }
      for (const part of s.layers) {
        for (const l of part) {
          l.mesh.count = l.n;
          l.mesh.instanceMatrix.needsUpdate = true;
          l.mesh.instanceMatrix.clearUpdateRanges();
          l.mesh.instanceMatrix.addUpdateRange(0, l.n * 16);
          l.mat.look.value.set(l.far * stretch, 1, l.near * stretch, stretch);
          drawn += l.n;
        }
      }
    }
    fieldInfo.drawn = drawn;
  }

  dispose(): void {
    for (const s of this.sources) {
      for (const part of s.layers) {
        for (const l of part) {
          l.mesh.geometry.dispose();
          l.mat.material.dispose();
        }
      }
    }
    this.group.clear();
  }
}

const box = new Box3();
function tileInView(tx: number, tz: number, y: number): boolean {
  box.min.set(tx * TILE - HALF, -20, tz * TILE - HALF);
  box.max.set(box.min.x + TILE, Math.max(y, 0) + 60, box.min.z + TILE);
  return frustum.intersectsBox(box);
}
