import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  type Material,
  Sphere,
  Vector3,
} from 'three';

import { frameQueue } from './frameQueue';
import type { WorkerJob } from './terrain.worker';
import {
  nodeIndices,
  nodeKey,
  nodeMinX,
  nodeMinZ,
  nodeSize,
  selectNodes,
  type NodeData,
  type NodeId,
} from './terrainBuild';

/** Land pieces kept ready (drawn or not) before the oldest unused are thrown away. */
const CACHE = 220;
/** Workers that build the land. */
const WORKERS = 2;

interface Entry {
  id: NodeId;
  mesh: Mesh | null;
  pending: boolean;
  used: number;
}

/** `?land=levels` paints every land piece by its detail level (to look for seams). */
const DEBUG_LEVELS =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('land') === 'levels';
const LEVEL_COLORS = ['#d04040', '#d0a040', '#40a0d0', '#60c060'];
const levelMats = new Map<number, Material>();
function levelMaterial(level: number): Material {
  let m = levelMats.get(level);
  if (!m) {
    m = new MeshLambertMaterial({ color: LEVEL_COLORS[level] ?? '#fff', wireframe: true });
    levelMats.set(level, m);
  }
  return m;
}

/** Numbers for the counter and the tests. */
export const terrainInfo = { pending: 0, shown: 0, built: 0, settled: false };

/**
 * The land in quadtree pieces, built in Web Workers. Each check (after a move, or while pieces
 * are coming) picks the pieces for the eye's place, and for where it will be in a second and a
 * half (flying is fast); the new set is shown only when every piece of it is ready, so there
 * are never holes.
 */
export class TerrainManager {
  readonly group = new Group();
  private readonly index = new BufferAttribute(nodeIndices(), 1);
  private readonly cache = new Map<string, Entry>();
  private readonly workers: Worker[] = [];
  private turn = 0;
  private shown: Entry[] = [];
  private tick = 0;
  private since = 0;
  private readonly wanted: NodeId[] = [];
  private readonly ahead: NodeId[] = [];
  private readonly last = new Vector3(Infinity, 0, 0);
  private readonly prev = new Vector3();
  private readonly velocity = new Vector3();

  constructor(
    private readonly material: Material,
    private readonly detail: number,
  ) {}

  start(): void {
    for (let i = 0; i < WORKERS; i++) {
      const w = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ kind: 'node'; data: NodeData }>) => {
        const data = e.data.data;
        frameQueue.push(() => {
          this.makeMesh(data);
        });
      };
      this.workers.push(w);
    }
  }

  stop(): void {
    for (const w of this.workers) w.terminate();
    this.workers.length = 0;
    for (const e of this.cache.values()) e.mesh?.geometry.dispose();
    this.cache.clear();
    this.group.clear();
    this.shown = [];
    terrainInfo.shown = 0;
    terrainInfo.settled = false;
  }

  update(x: number, y: number, z: number, dt: number): void {
    this.tick++;
    this.velocity.set(x, y, z).sub(this.prev).divideScalar(Math.max(dt, 1e-3));
    this.prev.set(x, y, z);
    this.since += dt;
    const last = this.last;
    const moved = Math.hypot(x - last.x, z - last.z, (y - last.y) * 0.5);
    // A check costs a little (new lists), so only after a move or while pieces are coming.
    if ((moved < 3 && terrainInfo.settled) || (this.since < 0.1 && moved < 12)) return;
    this.since = 0;
    selectNodes(x, y, z, this.detail, this.wanted);
    const now = this.wanted.map((id) => this.request(id));
    // Pieces for where the eye will be soon, built in advance.
    const v = this.velocity;
    selectNodes(x + v.x * 1.5, y, z + v.z * 1.5, this.detail, this.ahead);
    for (const id of this.ahead) this.request(id);
    let pending = 0;
    for (const e of this.cache.values()) if (e.pending) pending++;
    terrainInfo.pending = pending;
    if (now.every((e) => !e.pending)) {
      for (const e of this.shown) if (e.mesh) e.mesh.visible = false;
      for (const e of now) if (e.mesh) e.mesh.visible = true;
      this.shown = now;
      last.set(x, y, z);
      terrainInfo.shown = now.length;
      terrainInfo.settled = pending === 0;
      this.evict();
    } else {
      terrainInfo.settled = false;
    }
  }

  private request(id: NodeId): Entry {
    const key = nodeKey(id);
    const e = this.cache.get(key);
    if (e) {
      e.used = this.tick;
      return e;
    }
    const entry: Entry = { id, mesh: null, pending: true, used: this.tick };
    this.cache.set(key, entry);
    const job: WorkerJob = { kind: 'node', id };
    this.workers[this.turn++ % this.workers.length]?.postMessage(job);
    return entry;
  }

  private makeMesh(data: NodeData): void {
    const e = this.cache.get(data.key);
    if (!e) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(data.positions, 3));
    g.setAttribute('normal', new BufferAttribute(data.normals, 3));
    g.setIndex(this.index);
    const size = nodeSize(e.id.level);
    const x0 = nodeMinX(e.id);
    const z0 = nodeMinZ(e.id);
    g.boundingBox = new Box3(
      new Vector3(x0, data.minY, z0),
      new Vector3(x0 + size, data.maxY, z0 + size),
    );
    g.boundingSphere = g.boundingBox.getBoundingSphere(new Sphere());
    const mesh = new Mesh(g, DEBUG_LEVELS ? levelMaterial(e.id.level) : this.material);
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    this.group.add(mesh);
    e.mesh = mesh;
    e.pending = false;
    terrainInfo.built++;
  }

  private evict(): void {
    if (this.cache.size <= CACHE) return;
    const old = [...this.cache.values()]
      .filter((e) => !e.pending && !this.shown.includes(e))
      .sort((a, b) => a.used - b.used);
    for (const e of old.slice(0, this.cache.size - CACHE)) {
      if (e.mesh) {
        this.group.remove(e.mesh);
        e.mesh.geometry.dispose();
      }
      this.cache.delete(nodeKey(e.id));
    }
  }
}
