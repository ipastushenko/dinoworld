import {
  Box3,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  type Camera,
} from 'three';

import type { KindDraw } from '@/components/biomes/plantField';
import { frameQueue } from '@/components/jungle/frameQueue';
import {
  plantMaterial,
  type PlantLook,
  type PlantMaterial,
} from '@/components/jungle/plantMaterial';
import { CHUNK_SIZE, chunkOf } from '@/game/world3d/chunk';

import { cutMatrix, cutTrees, spotKey } from './cutRecord';
import { plantKey, STRIDE, type PlantData } from './plantBuild';
import type { PlantJob } from './plants.worker';

/**
 * The game's plants on screen, streamed by chunks (64 m) around the camera: the trees, rocks,
 * bushes and marks of every chunk within sight, the thick cover of the near ones. Each kind has
 * its parts and their steps of detail (plantKinds.ts), one instanced draw per step; a few times
 * a second the plants near enough and in view are copied into them (the matrices are made once,
 * when a chunk arrives). Like the showcases' PlantField, without their fixed plot.
 */

/** Cover is asked for this far (its longest reach is about a hundred metres). */
const COVER_REACH = 130;
const WORKERS = 2;

interface Layer {
  mesh: InstancedMesh;
  mat: PlantMaterial;
  near: number;
  far: number;
  n: number;
  cap: number;
}

interface KindSource {
  kind: KindDraw;
  /** Per part, per step. */
  layers: Layer[][];
  reach: number;
}

interface Block {
  /** Per kind: how many plants, the raw numbers and the ready matrices per part. */
  kinds: { src: KindSource; n: number; data: Float32Array; mats: Float32Array[] }[];
  minX: number;
  minZ: number;
  minY: number;
  maxY: number;
}

interface Slot {
  block: Block | null;
  pending: boolean;
  used: number;
}

export const plantStreamInfo = { drawn: 0, chunks: 0, pending: 0, settled: false };

const frustum = new Frustum();
const pv = new Matrix4();
/** Where the warming copies stand: tiny, far under the ground. */
const WARM_SPOT = new Matrix4().makeScale(1e-4, 1e-4, 1e-4).setPosition(0, -2000, 0);
const box = new Box3();

/** The look's program depends only on its code, not its name: equal looks share one. */
function lookKey(look: PlantLook): string {
  return `w-${JSON.stringify({ ...look, key: '' })}`;
}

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
  const n = Math.sin(yaw);
  out[at] = c * sx;
  out[at + 1] = 0;
  out[at + 2] = -n * sx;
  out[at + 3] = 0;
  out[at + 4] = 0;
  out[at + 5] = sy;
  out[at + 6] = 0;
  out[at + 7] = 0;
  out[at + 8] = n * sz;
  out[at + 9] = 0;
  out[at + 10] = c * sz;
  out[at + 11] = 0;
  out[at + 12] = x;
  out[at + 13] = y;
  out[at + 14] = z;
  out[at + 15] = 1;
}

export class PlantStream {
  readonly group = new Group();
  private readonly sources = new Map<string, KindSource>();
  private readonly slots = new Map<string, Slot>();
  private readonly workers: Worker[] = [];
  private turn = 0;
  private tick = 0;
  private since = 1;
  private lastX = Infinity;
  private lastZ = Infinity;
  private lastYaw = 0;
  /** The farthest any tall plant is seen (walking). */
  private readonly reach: number;

  constructor(
    private readonly seed: number,
    kinds: Map<string, KindDraw>,
    /** How far the land is seen here: no plant farther (the haze hides it anyway). */
    view: number,
  ) {
    this.group.name = 'gfx-trees';
    let reach = 0;
    for (const [name, kind] of kinds) {
      const layers = kind.parts.map((part) => {
        let near = 0;
        return part.steps.map((st, k) => {
          const far = Math.min(st.far, view);
          const look: PlantLook = { ...part.look, ...st.look };
          // Trees right by the camera dissolve (it follows the explorer through the forest, and
          // a crown or a trunk in front of it would hide everything).
          if (kind.role === 'tall' && (st.near ?? 0) === 0 && !name.startsWith('stone/'))
            look.fadeIn = Math.max(4, (part.scale?.[0] ?? 0) * 0.6);
          // Near trees and bushes thin out between the camera and the explorer.
          if (kind.role !== 'cover' && (st.near ?? 0) < 30) look.see = true;
          const mat = plantMaterial(lookKeyed(look));
          const mesh = new InstancedMesh(st.geometry, mat.material, 64);
          mesh.instanceMatrix.setUsage(DynamicDrawUsage);
          mesh.count = 0;
          mesh.frustumCulled = false;
          // The near trees and stones cast a real shadow (their far forms are in the haze).
          mesh.castShadow = kind.role === 'tall' && k === 0;
          mesh.receiveShadow = true;
          mesh.name = name;
          this.group.add(mesh);
          const layer: Layer = { mesh, mat, near: st.near ?? near, far, n: 0, cap: 64 };
          near = st.far;
          return layer;
        });
      });
      const src: KindSource = {
        kind,
        layers,
        reach: Math.max(0, ...layers.flat().map((l) => l.far)),
      };
      if (kind.role === 'tall') reach = Math.max(reach, src.reach);
      this.sources.set(name, src);
    }
    this.reach = reach;
  }

  start(): void {
    for (let i = 0; i < WORKERS; i++) {
      const w = new Worker(new URL('./plants.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ kind: 'plants'; data: PlantData }>) => {
        const data = e.data.data;
        frameQueue.push(() => {
          this.receive(data);
        });
      };
      const init: PlantJob = { kind: 'init', seed: this.seed };
      w.postMessage(init);
      this.workers.push(w);
    }
  }

  stop(): void {
    for (const w of this.workers) w.terminate();
    this.workers.length = 0;
    this.slots.clear();
    this.pending = 0;
    this.count();
    for (const s of this.sources.values()) {
      for (const l of s.layers.flat()) l.mat.material.dispose();
    }
    this.group.clear();
  }

  /** Every frame: asks for the chunks around, and gathers again after a move or a turn. */
  /**
   * While `on`, every kind not drawn yet shows one tiny copy far under the ground: all their
   * shaders (and shadow shaders) are built at the start, not on the way when a kind first comes
   * into sight (the driver finishes a shader only at its first real draw).
   */
  warm(on: boolean): void {
    for (const s of this.sources.values())
      for (const l of s.layers.flat()) {
        if (l.n > 0) continue;
        if (on) {
          l.mesh.setMatrixAt(0, WARM_SPOT);
          l.mesh.instanceMatrix.needsUpdate = true;
        }
        l.mesh.count = on ? 1 : 0;
        l.mesh.visible = on;
      }
  }

  update(camera: Camera, dt: number, air: number, vx: number, vz: number): void {
    this.tick++;
    this.since += dt;
    const p = camera.position;
    const e = camera.matrixWorld.elements;
    const yaw = Math.atan2(e[8], e[10]);
    const moved = (p.x - this.lastX) ** 2 + (p.z - this.lastZ) ** 2 > 9;
    // (a falling tree is drawn anew every frame)
    if (!moved && !cutTrees.falling && Math.abs(yaw - this.lastYaw) < 0.12 && this.since < 0.35)
      return;
    this.since = 0;
    if (moved) {
      this.lastX = p.x;
      this.lastZ = p.z;
      this.ask(p.x, p.z, air);
      this.ask(p.x + vx * 1.5, p.z + vz * 1.5, air);
      this.evict(p.x, p.z);
    }
    this.lastYaw = yaw;
    this.gather(camera, air);
  }

  private ask(x: number, z: number, air: number): void {
    const far = this.reach * (1 + 0.35 * air) + CHUNK_SIZE;
    const c0x = chunkOf(x - far);
    const c1x = chunkOf(x + far);
    const c0z = chunkOf(z - far);
    const c1z = chunkOf(z + far);
    for (let cz = c0z; cz <= c1z; cz++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const d = chunkDistance(cx, cz, x, z);
        if (d < far) this.want(cx, cz, false);
        if (d < COVER_REACH && air < 0.5) this.want(cx, cz, true);
      }
    }
    this.count();
  }

  private pending = 0;

  private count(): void {
    plantStreamInfo.pending = this.pending;
    plantStreamInfo.settled = this.pending === 0;
  }

  private want(cx: number, cz: number, cover: boolean): void {
    const key = plantKey(cx, cz, cover);
    const s = this.slots.get(key);
    if (s) {
      s.used = this.tick;
      return;
    }
    this.slots.set(key, { block: null, pending: true, used: this.tick });
    this.pending++;
    const job: PlantJob = { kind: 'chunk', cx, cz, cover };
    this.workers[this.turn++ % this.workers.length]?.postMessage(job);
  }

  private evict(x: number, z: number): void {
    const far = this.reach * 1.35 + CHUNK_SIZE * 2;
    for (const [key, s] of this.slots) {
      if (s.pending) continue;
      const cover = key.startsWith('c');
      const [cx, cz] = key.slice(1).split(',').map(Number);
      const d = chunkDistance(cx ?? 0, cz ?? 0, x, z);
      if (d > (cover ? COVER_REACH + CHUNK_SIZE : far)) this.slots.delete(key);
    }
  }

  private receive(data: PlantData): void {
    const slot = this.slots.get(data.key);
    if (!slot?.pending) return;
    this.pending--;
    this.count();
    const kinds: Block['kinds'] = [];
    for (const [name, raw] of Object.entries(data.sets)) {
      const src = this.sources.get(name);
      if (!src || !raw.length) continue;
      const n = raw.length / STRIDE;
      const mats = src.kind.parts.map((part) => {
        const m = new Float32Array(n * 16);
        const sc = part.scale ?? [1, 1, 1];
        for (let i = 0; i < n; i++) {
          const o = i * STRIDE;
          const s = raw[o + 4] ?? 1;
          compose(
            m,
            i * 16,
            raw[o] ?? 0,
            (raw[o + 1] ?? 0) + (part.lift ?? 0) * s,
            raw[o + 2] ?? 0,
            raw[o + 3] ?? 0,
            sc[0] * s,
            sc[1] * s,
            sc[2] * s,
          );
        }
        return m;
      });
      kinds.push({ src, n, data: raw, mats });
    }
    slot.block = {
      kinds,
      minX: data.cx * CHUNK_SIZE,
      minZ: data.cz * CHUNK_SIZE,
      minY: data.minY,
      maxY: data.maxY + 30,
    };
    slot.pending = false;
    // Show it at once (not at the next move).
    this.since = 1;
  }

  private gather(camera: Camera, air: number): void {
    const p = camera.position;
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pv);
    for (const s of this.sources.values()) for (const l of s.layers.flat()) l.n = 0;
    let chunks = 0;
    for (const slot of this.slots.values()) {
      const b = slot.block;
      if (!b) continue;
      const dx = Math.max(0, b.minX - p.x, p.x - b.minX - CHUNK_SIZE);
      const dz = Math.max(0, b.minZ - p.z, p.z - b.minZ - CHUNK_SIZE);
      const near = Math.hypot(dx, dz);
      box.min.set(b.minX, b.minY - 2, b.minZ);
      box.max.set(b.minX + CHUNK_SIZE, b.maxY, b.minZ + CHUNK_SIZE);
      if (!frustum.intersectsBox(box)) continue;
      chunks++;
      for (const k of b.kinds) {
        const role = k.src.kind.role;
        if (role === 'cover' && air > 0.5) continue;
        const stretch = role === 'tall' ? 1 + 0.35 * air : 1;
        if (near > k.src.reach * stretch) continue;
        const d = k.data;
        // Trees cut with the axe fall, are gone, then grow back (cutRecord.ts).
        const cutting = role === 'tall' && cutTrees.byKey.size > 0;
        for (let i = 0; i < k.n; i++) {
          const o = i * STRIDE;
          const x = d[o] ?? 0;
          const z = d[o + 2] ?? 0;
          const dist = Math.hypot(x - p.x, z - p.z) / stretch;
          const cut = cutting ? cutTrees.byKey.get(spotKey(x, z)) : undefined;
          for (let part = 0; part < k.src.layers.length; part++) {
            const steps = k.src.layers[part] ?? [];
            const src = k.mats[part];
            if (!src) continue;
            for (const l of steps) {
              if (dist < l.near || dist >= l.far) continue;
              if (l.n >= l.cap) grow(l);
              const dst = l.mesh.instanceMatrix.array;
              const from = i * 16;
              const to = l.n * 16;
              if (cut) {
                if (!cutMatrix(cut, x, d[o + 1] ?? 0, z, src, from, dst, to)) continue;
              } else for (let c = 0; c < 16; c++) dst[to + c] = src[from + c] ?? 0;
              l.n++;
            }
          }
        }
      }
    }
    let drawn = 0;
    for (const s of this.sources.values()) {
      const stretch = s.kind.role === 'tall' ? 1 + 0.35 * air : 1;
      for (const l of s.layers.flat()) {
        l.mesh.count = l.n;
        l.mesh.visible = l.n > 0;
        const m = l.mesh.instanceMatrix;
        m.clearUpdateRanges();
        m.addUpdateRange(0, l.n * 16);
        m.needsUpdate = true;
        l.mat.look.value.set(l.far * stretch, 1, l.near * stretch, stretch);
        drawn += l.n;
      }
    }
    plantStreamInfo.drawn = drawn;
    plantStreamInfo.chunks = chunks;
  }
}

/** Gives the look a key from its code (equal looks share one program). */
function lookKeyed(look: PlantLook): PlantLook {
  return { ...look, key: lookKey(look) };
}

/** Twice the room: a new buffer with the old plants in it. */
function grow(l: Layer): void {
  const cap = l.cap * 2;
  const a = new InstancedBufferAttribute(new Float32Array(cap * 16), 16);
  a.setUsage(DynamicDrawUsage);
  a.array.set(l.mesh.instanceMatrix.array.subarray(0, l.n * 16));
  l.mesh.instanceMatrix = a;
  l.cap = cap;
}

function chunkDistance(cx: number, cz: number, x: number, z: number): number {
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const dx = Math.max(0, x0 - x, x - x0 - CHUNK_SIZE);
  const dz = Math.max(0, z0 - z, z - z0 - CHUNK_SIZE);
  return Math.hypot(dx, dz);
}
