import {
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MultiplyBlending,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  ShaderMaterial,
  Vector3,
  type Camera,
} from 'three';

import {
  ARCH,
  DIPLO_TRAIL,
  heightAt,
  LAVA_TRAIL,
  newGround,
  REX_TRAIL,
  sample,
  type Polyline,
} from '../jungleLayout';
import { archGeometry } from '../landmarkShapes';

import { setBodies, type Body } from './bodies';
import { Creature } from './creature';
import { loadCreature, type CreatureAsset } from './creatureAsset';
import { syncCreatureLight } from './creatureMaterial';
import { Dust } from './dust';
import { Flight } from './flight';
import { Footprints } from './footprints';
import { disposeTree, feedTree } from './leafBranch';
import { idleCommand, type Command, type StepEvent } from './motion';

/**
 * The dinosaurs living in the jungle, each where its colouring belongs (the child's choice:
 * jungle, dry land, rocks):
 * - the green T-rex walks the stream's bank down to the pond and back; come close and it
 *   turns, crouches and roars;
 * - the grey-orange T-rex walks the volcano's dry slope;
 * - the long-neck walks the pond's south side between two trees and eats from their low
 *   boughs, glancing at you now and then;
 * - a flock of four pterodactyls circles over the clearing, now and then flies off to sit on
 *   the rock arch and preen, and takes off again when you come near (or after a while).
 * Far animals pose less often (every 2nd or 4th frame); a soft shadow lies under each; the
 * camera cannot walk through them.
 */

const g = newGround();
const ground = (x: number, z: number) => heightAt(x, z);
/** Wet mud by the water: prints sink deeper there, steps splash mud. */
const wetAt = (x: number, z: number) => {
  sample(x, z, g);
  return Math.max(0, Math.min(1, 1 - g.water / 4));
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Every few metres of a trail, as walking targets. */
function waypoints(line: Polyline, every: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < line.xs.length; i += every) out.push([line.xs[i] ?? 0, line.zs[i] ?? 0]);
  const n = line.xs.length - 1;
  if (n % every) out.push([line.xs[n] ?? 0, line.zs[n] ?? 0]);
  return out;
}

type WalkerState = 'walk' | 'pause' | 'roar' | 'face' | 'eat';

interface Walker {
  name: string;
  c: Creature;
  cmd: Command;
  look: Vector3;
  pts: [number, number][];
  i: number;
  dir: 1 | -1;
  state: WalkerState;
  t: number;
  lastRoar: number;
  /** The long-neck's two feeding spots, at the trail's ends (0: start, 1: end). */
  feed?: [Vector3, Vector3];
  reach: number;
  acc: number;
  heavy: boolean;
  size: Size;
}

/** The soft shadow's size: length, width, and how far forward its middle is. */
interface Size {
  len: number;
  wide: number;
  mid: number;
}

function sizeOf(asset: CreatureAsset): Size {
  const zs = asset.desc.joints.map((j) => j.at[2]);
  const xs = asset.desc.joints.map((j) => Math.abs(j.at[0]));
  const len = Math.max(...zs) - Math.min(...zs);
  return {
    len,
    wide: Math.max(len * 0.3, Math.max(...xs) * 2.2),
    mid: (Math.max(...zs) + Math.min(...zs)) / 2,
  };
}

interface Flier {
  name: string;
  c: Creature;
  cmd: Command;
  look: Vector3;
  f: Flight;
  perch: Vector3;
  acc: number;
  size: Size;
  /** Seconds until it takes off (a startled flock goes one after another); <0: not waiting. */
  delay: number;
}

/** Light shadows (multiplied over the ground) under each animal. */
function shadowMesh(count: number): InstancedMesh {
  const geo = new PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aStrength;
      varying vec2 vUv;
      varying float vStrength;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        // Fades out far away (the haze is there instead).
        vStrength = aStrength * (1.0 - smoothstep(140.0, 320.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vStrength;
      void main() {
        float d = length(vUv * 2.0 - 1.0);
        float a = (1.0 - smoothstep(0.35, 1.0, d)) * vStrength;
        // A cool, soft shade: red goes most, blue least.
        gl_FragColor = vec4(vec3(1.0) - a * vec3(0.5, 0.44, 0.32), 1.0);
      }`,
    blending: MultiplyBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const m = new InstancedMesh(geo, mat, count);
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  const s = new InstancedBufferAttribute(new Float32Array(count), 1);
  s.setUsage(DynamicDrawUsage);
  geo.setAttribute('aStrength', s);
  m.frustumCulled = false;
  m.renderOrder = 1;
  return m;
}

const _m = new Matrix4();
const _q = new Quaternion();
const _q2 = new Quaternion();
const _n = new Vector3();
const _p = new Vector3();
const _s = new Vector3();
const UP = new Vector3(0, 1, 0);

export const herdState = { ready: false };

/** The scene's herd, for the look test. */
export const herdRef: { current: Herd | null } = { current: null };

export class Herd {
  readonly root = new Group();
  readonly footprints = new Footprints(ground, wetAt);
  readonly dust = new Dust();
  private walkers: Walker[] = [];
  private fliers: Flier[] = [];
  private shadows: InstancedMesh | null = null;
  private trees: Group[] = [];
  private time = 0;
  private frameNo = 0;
  private flock: 'circle' | 'toPerch' | 'perched' = 'circle';
  private flockT = 0;
  private perchTop: { x: number; z: number; y: number }[] = [];
  private readonly bodies: Body[] = [];
  private disposed = false;
  /** For pictures: everyone holds still (the pose stays as it is). */
  paused = false;

  constructor() {
    this.root.add(this.footprints.mesh);
    this.root.add(this.dust.mesh);
  }

  async load(): Promise<void> {
    const [trex, diplo, ptero] = await Promise.all([
      loadCreature('trex'),
      loadCreature('diplodocus'),
      loadCreature('ptero'),
    ]);
    if (this.disposed) return;
    this.walkers.push(this.walker('rex-stream', trex, 0, REX_TRAIL, 4));
    this.walkers.push(this.walker('rex-volcano', trex, 2, LAVA_TRAIL, 3));
    const d = this.walker('diplodocus', diplo, 0, DIPLO_TRAIL, 3);
    this.plantFeedTrees(d);
    this.walkers.push(d);
    this.makeFlock(ptero);
    for (const w of this.walkers) this.root.add(w.c.group);
    for (const f of this.fliers) this.root.add(f.c.group);
    this.shadows = shadowMesh(this.walkers.length + this.fliers.length);
    this.root.add(this.shadows);
    herdState.ready = true;
  }

  private walker(
    name: string,
    asset: CreatureAsset,
    coloring: number,
    trail: Polyline,
    every: number,
  ): Walker {
    const pts = waypoints(trail, every);
    // Start a third of the way along, walking on.
    const i = Math.floor(pts.length / 3);
    const a = pts[i] ?? [0, 0];
    const b = pts[i + 1] ?? a;
    const heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const c = new Creature(asset, coloring, { x: a[0], z: a[1], heading }, ground);
    const head = asset.desc.joints.find((j) => j.name === 'head')?.at ?? [0, 1, 1];
    return {
      name,
      c,
      cmd: idleCommand(),
      look: new Vector3(),
      pts,
      i: i + 1,
      dir: 1,
      state: 'walk',
      t: 0,
      lastRoar: -30,
      reach: head[2] + head[1] * 0.25,
      acc: 0,
      heavy: asset.desc.gait.heavy,
      size: sizeOf(asset),
    };
  }

  /** Two trees with low boughs at the ends of the long-neck's trail. */
  private plantFeedTrees(w: Walker): void {
    const head = w.c.asset.desc.joints.find((j) => j.name === 'head')?.at ?? [0, 1, 1];
    const ends: [number, number][] = [
      [0, 1],
      [w.pts.length - 1, w.pts.length - 2],
    ];
    const spots = ends.map(([e, inner]) => {
      const [ex, ez] = w.pts[e] ?? [0, 0];
      const [ix, iz] = w.pts[inner] ?? [0, 0];
      const len = Math.hypot(ex - ix, ez - iz) || 1;
      const ux = (ex - ix) / len;
      const uz = (ez - iz) / len;
      // The leaves where the stretched head gets to, the trunk a little beyond.
      const lx = ex + ux * w.reach;
      const lz = ez + uz * w.reach;
      const tx = lx + ux * 2.5;
      const tz = lz + uz * 2.5;
      const leaves = new Vector3(lx, ground(lx, lz) + head[1] * 1.3, lz);
      const foot = ground(tx, tz);
      const tree = feedTree(19, leaves.y - 1 - foot, 2.5);
      tree.position.set(tx, foot - 0.2, tz);
      tree.rotation.y = Math.atan2(-ux, -uz);
      this.trees.push(tree);
      this.root.add(tree);
      return leaves;
    });
    w.feed = [spots[0] ?? new Vector3(), spots[1] ?? new Vector3()];
  }

  /** Four pterodactyls (two of the rocks, two of the jungle) and their seats on the arch. */
  private makeFlock(asset: CreatureAsset): void {
    // The arch's top, found by casting down onto its shape.
    const arch = new Mesh(archGeometry());
    const ray = new Raycaster();
    const ca = Math.cos(ARCH.yaw);
    const sa = Math.sin(ARCH.yaw);
    const stand = asset.desc.joints[0]?.at[1] ?? 0.3;
    for (let k = 0; k < 4; k++) {
      const along = (k - 1.5) * 1.9;
      const depth = (k % 2 ? 0.6 : -0.6) * 1.5;
      const x = ARCH.x + along * ca + depth * sa;
      const z = ARCH.z - along * sa + depth * ca;
      ray.set(_p.set(x, 400, z), _n.set(0, -1, 0));
      const hit = ray.intersectObject(arch)[0];
      this.perchTop.push({ x, z, y: hit ? hit.point.y : heightAt(x, z) + 60 });
    }
    arch.geometry.dispose();
    const seats = this.perchTop;
    const pteroGround = (x: number, z: number) => {
      for (const s of seats) if ((x - s.x) ** 2 + (z - s.z) ** 2 < 1.6) return s.y;
      return heightAt(x, z);
    };
    this.pteroGround = pteroGround;
    const colorings = [2, 0, 2, 0];
    colorings.forEach((col, k) => {
      const s = seats[k] ?? { x: 0, z: 0, y: 0 };
      const c = new Creature(asset, col, { x: s.x, z: s.z, heading: ARCH.yaw }, pteroGround);
      const f = new Flight({
        cx: 40,
        cz: 10,
        radius: 24 + k * 4,
        height: 30 + (k % 2) * 5,
        speed: 9 + k * 0.4,
        dir: 1,
        angle: 0,
        seed: k * 1.7,
      });
      // Seen circling when the scene opens, spread round the circle.
      f.cruiseNow(heightAt, k * 1.6);
      this.fliers.push({
        name: `ptero-${k}`,
        c,
        cmd: idleCommand(),
        look: new Vector3(),
        f,
        perch: new Vector3(s.x, s.y + stand, s.z),
        acc: 0,
        size: sizeOf(asset),
        delay: -1,
      });
    });
  }

  private pteroGround: (x: number, z: number) => number = ground;

  /** For the look test: the flock sits on the arch at once. */
  perchNow(): void {
    this.flock = 'perched';
    this.flockT = 0;
    for (const f of this.fliers) {
      f.f.state = 'ground';
      f.delay = -1;
      const r = f.c.rig;
      r.x = f.perch.x;
      r.z = f.perch.z;
      r.heading = ARCH.yaw + Math.PI / 2;
      r.land(this.pteroGround);
    }
  }

  /** Where each animal is (for the look test). */
  where(): { name: string; x: number; y: number; z: number; heading: number; state: string }[] {
    return [
      ...this.walkers.map((w) => ({
        name: w.name,
        x: w.c.rig.x,
        y: w.c.rig.groundY,
        z: w.c.rig.z,
        heading: w.c.rig.heading,
        state: w.state,
      })),
      ...this.fliers.map((f) => ({
        name: f.name,
        x: f.f.flying ? f.f.where.x : f.c.rig.x,
        y: f.f.flying ? f.f.where.y : f.c.rig.groundY,
        z: f.f.flying ? f.f.where.z : f.c.rig.z,
        heading: f.c.rig.heading,
        state: f.f.state,
      })),
      // The feeding trees too (for pictures): their front is where the low bough reaches.
      ...this.trees.map((t, k) => ({
        name: `feed-tree-${k}`,
        x: t.position.x,
        y: t.position.y,
        z: t.position.z,
        heading: t.rotation.y,
        state: 'tree',
      })),
    ];
  }

  update(dt: number, camera: Camera): void {
    if (!herdState.ready || this.paused) return;
    syncCreatureLight();
    this.time += dt;
    this.frameNo++;
    this.footprints.update(this.time);
    this.dust.update(this.time);
    const cam = camera.position;
    for (const w of this.walkers) this.think(w, dt, cam);
    this.flockThink(dt, cam);
    this.bodies.length = 0;
    let n = 0;
    for (const w of this.walkers) {
      this.pose(w, w.cmd, dt, camera, ground, (e) => {
        this.step(w, e);
      });
      const r = w.c.rig;
      this.bodies.push({ x: r.bodyX, z: r.bodyZ, r: w.heavy ? 3 : 1 });
      this.shadow(n++, r.bodyX, r.bodyZ, r.heading, w, ground(r.bodyX, r.bodyZ), 1);
    }
    for (const f of this.fliers) {
      const flying = f.f.flying;
      this.pose(f, f.cmd, dt, camera, this.pteroGround);
      const p = flying ? f.f.where : null;
      const x = p ? p.x : f.c.rig.bodyX;
      const z = p ? p.z : f.c.rig.bodyZ;
      const gy = ground(x, z);
      const high = p ? p.y - gy : f.c.rig.groundY - gy;
      // On the arch the shade falls on the rock under it; in the air it fades with height.
      const onRock = !p && high > 2;
      this.shadow(
        n++,
        x,
        z,
        f.c.rig.heading,
        f,
        onRock ? f.c.rig.groundY : gy,
        onRock ? 1 : Math.max(0, 1 - high / 30),
      );
    }
    setBodies(this.bodies);
    const sh = this.shadows;
    if (sh) {
      sh.instanceMatrix.needsUpdate = true;
      const a = sh.geometry.getAttribute('aStrength');
      a.needsUpdate = true;
    }
  }

  /** Poses an animal; far ones every 2nd or 4th frame (with the time saved up). */
  private pose(
    a: Walker | Flier,
    cmd: Command,
    dt: number,
    camera: Camera,
    gr: (x: number, z: number) => number,
    onStep?: (e: StepEvent) => void,
  ): void {
    a.acc += dt;
    const d = camera.position.distanceTo(a.c.group.position);
    const every = d < 90 ? 1 : d < 220 ? 2 : 4;
    if (this.frameNo % every !== 0) return;
    a.c.update(Math.min(a.acc, 0.1), cmd, gr, camera, onStep);
    a.acc = 0;
  }

  private step(w: Walker, e: StepEvent): void {
    this.footprints.add(e.leg.print, e.x, e.z, e.yaw, e.leg.printSize, e.side, this.time);
    // Dust or mud only from real steps, not the little shuffles of coming to a stop.
    if (w.heavy && e.force > 0.4) {
      const wet = wetAt(e.x, e.z) > 0.5;
      const size = e.leg.printSize * 1.5 * (0.5 + 0.5 * e.force);
      this.dust.add(e.x, ground(e.x, e.z), e.z, size, wet, this.time);
    }
  }

  private shadow(
    i: number,
    x: number,
    z: number,
    heading: number,
    a: Walker | Flier,
    y: number,
    strength: number,
  ): void {
    const sh = this.shadows;
    if (!sh) return;
    const { len, wide, mid } = a.size;
    // Lying on the slope.
    _n.set(
      heightAt(x - 1, z) - heightAt(x + 1, z),
      2,
      heightAt(x, z - 1) - heightAt(x, z + 1),
    ).normalize();
    _q.setFromUnitVectors(UP, _n);
    _q2.setFromAxisAngle(UP, heading);
    _q.multiply(_q2);
    _p.set(x + Math.sin(heading) * mid * 0.3, y + 0.05, z + Math.cos(heading) * mid * 0.3);
    _s.set(wide, 1, len * 0.75);
    sh.setMatrixAt(i, _m.compose(_p, _q, _s));
    const s = sh.geometry.getAttribute('aStrength');
    s.setX(i, strength * 0.9);
  }

  /** The walkers' minds: follow the trail, stop at its ends, react to the camera. */
  private think(w: Walker, dt: number, cam: Vector3): void {
    const r = w.c.rig;
    const gait = w.c.asset.desc.gait;
    const cmd = w.cmd;
    Object.assign(cmd, idleCommand());
    w.t += dt;
    const dCam = Math.hypot(cam.x - r.x, cam.z - r.z);
    // The T-rexes roar at whoever comes close (not too often).
    if (w.heavy && !w.feed && w.state !== 'roar' && dCam < 22 && this.time - w.lastRoar > 20) {
      w.state = 'roar';
      w.t = 0;
    }
    const steer = (tx: number, tz: number, slow: number) => {
      const err = wrap(Math.atan2(tx - r.x, tz - r.z) - r.heading);
      cmd.turn = clamp(err * 1.2, -0.6, 0.6);
      cmd.speed = gait.speed * slow * Math.max(0.3, 1 - Math.abs(err) / 1.2);
      return err;
    };
    if (w.state === 'roar') {
      cmd.look = w.look.copy(cam);
      if (w.t < 0.8) {
        cmd.crouch = 1;
        cmd.brow = -1;
      } else if (w.t < 2.6) {
        w.look.y += 8;
        cmd.crouch = 0.5;
        cmd.jaw = 1;
        cmd.brow = -1;
      } else if (w.t < 5) {
        cmd.brow = 0.3;
      } else {
        w.lastRoar = this.time;
        w.state = 'walk';
        w.t = 0;
      }
      return;
    }
    if (w.state === 'walk') {
      const p = w.pts[w.i];
      if (!p) return;
      steer(p[0], p[1], 1);
      // Looking at you as it passes, if you are near.
      if (dCam < 35) cmd.look = w.look.copy(cam);
      if (Math.hypot(p[0] - r.x, p[1] - r.z) < 3) {
        const next = w.i + w.dir;
        if (next < 0 || next >= w.pts.length) {
          w.state = w.feed ? 'face' : 'pause';
          w.t = 0;
        } else {
          w.i = next;
        }
      }
      return;
    }
    if (w.state === 'pause') {
      // A look round at the trail's end, then back the other way.
      if (w.t > 4) {
        w.dir = w.dir > 0 ? -1 : 1;
        w.i = clamp(w.i + w.dir, 0, w.pts.length - 1);
        w.state = 'walk';
        w.t = 0;
      }
      return;
    }
    const leaves = w.feed?.[w.dir > 0 ? 1 : 0];
    if (!leaves) return;
    if (w.state === 'face') {
      // Up to the tree until the leaves are within the neck's reach, facing them.
      const err = steer(leaves.x, leaves.z, 0.5);
      const dist = Math.hypot(leaves.x - r.x, leaves.z - r.z);
      if (dist < w.reach + 0.5) cmd.speed = 0;
      if ((dist < w.reach + 0.5 && Math.abs(err) < 0.15) || w.t > 20) {
        w.state = 'eat';
        w.t = 0;
      }
      return;
    }
    // Eating: reaching into the leaves and chewing, a glance at you now and then.
    const t = w.t % 8;
    const glance = dCam < 60 && t > 5.5 && t < 7.2;
    cmd.look = glance ? w.look.copy(cam) : w.look.copy(leaves);
    cmd.brow = glance ? 0.5 : 0;
    cmd.jaw = 0.18 + 0.18 * Math.sin(this.time * 6.5);
    if (w.t > 26) {
      w.state = 'pause';
      w.t = 0;
    }
  }

  /** The flock: circle a while, fly off to the arch and sit, take off when someone comes. */
  private flockThink(dt: number, cam: Vector3): void {
    this.flockT += dt;
    if (this.flock === 'circle' && this.flockT > 55) {
      this.flock = 'toPerch';
      this.flockT = 0;
      for (const f of this.fliers) f.f.land(f.perch);
    } else if (this.flock === 'toPerch' && this.fliers.every((f) => f.f.state === 'ground')) {
      this.flock = 'perched';
      this.flockT = 0;
    } else if (this.flock === 'perched') {
      const p = this.fliers[0]?.perch;
      const near = p ? cam.distanceTo(p) < 28 : false;
      if (near || this.flockT > 40) {
        this.flock = 'circle';
        this.flockT = 0;
        // One after another, as a startled flock does.
        this.fliers.forEach((f, k) => {
          f.delay = k * 0.18;
        });
      }
    }
    this.fliers.forEach((f, k) => {
      const cmd = f.cmd;
      Object.assign(cmd, idleCommand());
      const fl = f.f;
      if (f.delay >= 0) {
        f.delay -= dt;
        if (f.delay < 0) fl.takeOff(f.c.rig.x, f.c.rig.groundY, f.c.rig.z, f.c.rig.heading);
      }
      if (fl.update(dt, heightAt, f.c.rig.jointWorld(0, _p).y)) f.c.rig.land(this.pteroGround);
      if (fl.state !== 'ground') {
        cmd.crouch = fl.crouch;
        cmd.air = fl.flying ? fl.pose : null;
        return;
      }
      if (fl.settling > 0) {
        // Just down: a few small steps while the wings fold.
        const st = fl.settleSteps();
        cmd.speed = st.speed;
        cmd.turn = st.turn;
        return;
      }
      // Sitting: preening by turns, or watching whoever comes.
      const t = this.flockT + k * 2.3;
      const d = cam.distanceTo(f.perch);
      if (d < 70) {
        cmd.look = f.look.copy(cam);
        cmd.brow = 0.4;
      } else if (Math.sin(t * 0.35) > 0) {
        const side = Math.floor(t / 3.5) % 2 === 0 ? 'L' : 'R';
        const desc = f.c.asset.desc;
        const el = desc.joints.findIndex((j) => j.name === `elbow${side}`);
        const wr = desc.joints.findIndex((j) => j.name === `wrist${side}`);
        f.c.rig.jointWorld(el, f.look);
        f.c.rig.jointWorld(wr, _p);
        cmd.look = f.look.lerp(_p, 0.6);
        cmd.crouch = 0.6;
        cmd.bend = 1;
        cmd.jaw = Math.sin(t * 2.2) > 0 ? 0.25 + 0.25 * Math.sin(t * 14) : 0;
      }
    });
  }

  dispose(): void {
    this.disposed = true;
    herdState.ready = false;
    setBodies([]);
    for (const w of this.walkers) w.c.dispose();
    for (const f of this.fliers) f.c.dispose();
    for (const t of this.trees) disposeTree(t);
    this.footprints.dispose();
    this.dust.dispose();
    this.shadows?.geometry.dispose();
  }
}
