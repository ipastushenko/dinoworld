import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  Sphere,
  Vector3,
  type Material,
} from 'three';

import { frameQueue } from '@/components/jungle/frameQueue';
import { nodeIndices } from '@/components/jungle/terrainBuild';

import type { LandJob } from './land.worker';
import type { LandData } from './landBuild';
import { landKey, landMinX, landMinZ, landSize, selectLand, type LandId } from './landNodes';

/** Land pieces kept ready (drawn or not) before the oldest unused are thrown away. */
const CACHE = 260;
/** Workers that build the land. */
const WORKERS = 3;

interface Entry {
  id: LandId;
  ground: Mesh | null;
  water: Mesh | null;
  pending: boolean;
  used: number;
}

/** Numbers for the counter and the tests. */
export const landInfo = { pending: 0, shown: 0, built: 0, settled: false };

/**
 * The game's endless land in quadtree pieces, built in Web Workers from the game's own world.
 * Each check picks the pieces for the eye's place and for where it will be in a second and a
 * half; the new set is shown only when all of it is ready, so there are never holes.
 */
export class LandManager {
  readonly group = new Group();
  /** The ground and the water apart, by the measuring bench's names (gfxSwitches). */
  private readonly grounds = new Group();
  private readonly waters = new Group();
  private readonly index = new BufferAttribute(nodeIndices(), 1);
  private readonly cache = new Map<string, Entry>();
  private readonly workers: Worker[] = [];
  private turn = 0;
  private shown: Entry[] = [];
  private tick = 0;
  private since = 0;
  private readonly wanted: LandId[] = [];
  private readonly ahead: LandId[] = [];
  private readonly last = new Vector3(Infinity, 0, 0);
  private readonly prev = new Vector3();
  private readonly velocity = new Vector3();

  constructor(
    private readonly seed: number,
    private readonly ground: Material,
    private readonly waterMaterial: Material,
    private readonly detail: number,
  ) {
    this.group.name = 'world-land';
    this.grounds.name = 'gfx-ground';
    this.waters.name = 'gfx-water';
    this.group.add(this.grounds, this.waters);
  }

  start(): void {
    this.warm();
    for (let i = 0; i < WORKERS; i++) {
      const w = new Worker(new URL('./land.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ kind: 'node'; data: LandData }>) => {
        const data = e.data.data;
        frameQueue.push(() => {
          this.makeMeshes(data);
        });
      };
      const init: LandJob = { kind: 'init', seed: this.seed };
      w.postMessage(init);
      this.workers.push(w);
    }
  }

  stop(): void {
    this.unwarm();
    for (const w of this.workers) w.terminate();
    this.workers.length = 0;
    for (const e of this.cache.values()) {
      e.ground?.geometry.dispose();
      e.water?.geometry.dispose();
    }
    this.cache.clear();
    this.grounds.clear();
    this.waters.clear();
    this.shown = [];
    landInfo.shown = 0;
    landInfo.settled = false;
  }

  /** Forget the pieces' checks: the next update looks again (after a jump across the map). */
  reset(): void {
    this.last.set(Infinity, 0, 0);
  }

  update(x: number, y: number, z: number, dt: number): void {
    this.tick++;
    if (this.tick === 4) this.unwarm();
    this.velocity.set(x, y, z).sub(this.prev).divideScalar(Math.max(dt, 1e-3));
    // A jump (a teleport, the start) is not a speed.
    if (this.velocity.lengthSq() > 200 * 200) this.velocity.set(0, 0, 0);
    this.prev.set(x, y, z);
    this.since += dt;
    const last = this.last;
    const moved = Math.hypot(x - last.x, z - last.z, (y - last.y) * 0.5);
    if ((moved < 3 && landInfo.settled) || (this.since < 0.1 && moved < 12)) return;
    this.since = 0;
    selectLand(x, y, z, this.detail, this.wanted);
    const now = this.wanted.map((id) => this.request(id));
    const v = this.velocity;
    selectLand(x + v.x * 1.5, y, z + v.z * 1.5, this.detail, this.ahead);
    for (const id of this.ahead) this.request(id);
    let pending = 0;
    for (const e of this.cache.values()) if (e.pending) pending++;
    landInfo.pending = pending;
    if (now.every((e) => !e.pending)) {
      for (const e of this.shown) this.show(e, false);
      for (const e of now) this.show(e, true);
      this.shown = now;
      last.set(x, y, z);
      landInfo.shown = now.length;
      landInfo.settled = pending === 0;
      this.evict();
    } else {
      landInfo.settled = false;
    }
  }

  private warmers: Mesh[] = [];

  /**
   * One small triangle of each material, drawn out of sight in the first frames: the driver
   * finishes a shader at its first real draw, so the first land piece or pond never jerks.
   */
  private warm(): void {
    const tri = (attrs: Record<string, BufferAttribute>) => {
      const g = new BufferGeometry();
      for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a);
      return g;
    };
    const pos = () =>
      new BufferAttribute(new Float32Array([0, -900, 0, 1, -900, 0, 0, -900, 1]), 3);
    const bytes = () => new BufferAttribute(new Uint8Array(12), 4, true);
    const ground = tri({
      position: pos(),
      normal: new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3),
      aMask: bytes(),
      aBio0: bytes(),
      aBio1: bytes(),
      aBio2: bytes(),
    });
    const water = tri({ position: pos(), aDepth: new BufferAttribute(new Uint8Array(3), 1, true) });
    for (const [g, m] of [
      [ground, this.ground],
      [water, this.waterMaterial],
    ] as const) {
      const mesh = new Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.receiveShadow = m === this.ground;
      this.group.add(mesh);
      this.warmers.push(mesh);
    }
  }

  private unwarm(): void {
    for (const m of this.warmers) {
      this.group.remove(m);
      m.geometry.dispose();
    }
    this.warmers.length = 0;
  }

  private show(e: Entry, on: boolean): void {
    if (e.ground) e.ground.visible = on;
    if (e.water) e.water.visible = on;
  }

  private request(id: LandId): Entry {
    const key = landKey(id);
    const e = this.cache.get(key);
    if (e) {
      e.used = this.tick;
      return e;
    }
    const entry: Entry = { id, ground: null, water: null, pending: true, used: this.tick };
    this.cache.set(key, entry);
    const job: LandJob = { kind: 'node', id };
    this.workers[this.turn++ % this.workers.length]?.postMessage(job);
    return entry;
  }

  private makeMeshes(data: LandData): void {
    const e = this.cache.get(data.key);
    if (!e) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(data.positions, 3));
    g.setAttribute('normal', new BufferAttribute(data.normals, 3));
    g.setAttribute('aMask', new BufferAttribute(data.mask, 4, true));
    // The biomes' weights: one array, three attributes of four (interleaved by hand).
    const bio = data.biome;
    const n = bio.length / 12;
    for (let k = 0; k < 3; k++) {
      const part = new Uint8Array(n * 4);
      for (let v = 0; v < n; v++) part.set(bio.subarray(v * 12 + k * 4, v * 12 + k * 4 + 4), v * 4);
      g.setAttribute(`aBio${k}`, new BufferAttribute(part, 4, true));
    }
    g.setIndex(this.index);
    const size = landSize(e.id.level);
    const x0 = landMinX(e.id);
    const z0 = landMinZ(e.id);
    g.boundingBox = new Box3(
      new Vector3(x0, data.minY, z0),
      new Vector3(x0 + size, data.maxY, z0 + size),
    );
    g.boundingSphere = g.boundingBox.getBoundingSphere(new Sphere());
    const ground = new Mesh(g, this.ground);
    ground.matrixAutoUpdate = false;
    ground.receiveShadow = true;
    ground.visible = false;
    this.grounds.add(ground);
    e.ground = ground;
    if (data.water?.index.length) {
      const wg = new BufferGeometry();
      wg.setAttribute('position', new BufferAttribute(data.water.positions, 3));
      wg.setAttribute('aDepth', new BufferAttribute(data.water.depth, 1, true));
      wg.setIndex(new BufferAttribute(data.water.index, 1));
      wg.boundingBox = new Box3(new Vector3(x0, -0.1, z0), new Vector3(x0 + size, 0.1, z0 + size));
      wg.boundingSphere = wg.boundingBox.getBoundingSphere(new Sphere());
      const water = new Mesh(wg, this.waterMaterial);
      water.matrixAutoUpdate = false;
      water.renderOrder = 1;
      water.visible = false;
      this.waters.add(water);
      e.water = water;
    }
    e.pending = false;
    landInfo.built++;
  }

  private evict(): void {
    if (this.cache.size <= CACHE) return;
    const old = [...this.cache.values()]
      .filter((e) => !e.pending && !this.shown.includes(e))
      .sort((a, b) => a.used - b.used);
    for (const e of old.slice(0, this.cache.size - CACHE)) {
      for (const m of [e.ground, e.water]) {
        if (!m) continue;
        m.removeFromParent();
        m.geometry.dispose();
      }
      this.cache.delete(landKey(e.id));
    }
  }
}
