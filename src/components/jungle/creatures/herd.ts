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

import { giantSeats } from '../giantTree';
import {
  ARCH,
  DIPLO_TRAIL,
  heightAt,
  LAVA_TRAIL,
  newGround,
  REX_TRAIL,
  sample,
} from '../jungleLayout';
import { archGeometry } from '../landmarkShapes';

import { setBodies, type Body } from './bodies';
import { Creature } from './creature';
import { loadCreature, type CreatureAsset } from './creatureAsset';
import { syncCreatureLight } from './creatureMaterial';
import { Dust } from './dust';
import { Family, Trail, type FamilyOptions, type Member } from './family';
import { Flight } from './flight';
import { Footprints } from './footprints';
import { disposeTree, feedTree, type FeedStyle } from './leafBranch';
import { idleCommand, type Command, type StepEvent } from './motion';

/**
 * The dinosaurs living in the jungle, each where its colouring belongs (the child's choice:
 * jungle, dry land, rocks), in numbers as in nature — a herd of plant-eaters, a few hunters:
 * - the green T-rex and its youngster walk the stream's bank down to the pond and back; come
 *   close and the T-rex turns, crouches and roars, the youngster a moment later;
 * - the grey-orange T-rex walks the volcano's dry slope alone;
 * - a herd of long-necks — three grown, two young in between — walks from the pond round to
 *   the river bank and back, one behind another; at each end the grown ones eat from the low
 *   boughs of their trees and the young graze; come close or let a T-rex roar nearby and the
 *   whole herd hurries off the other way;
 * - a flock of four pterodactyls circles over the clearing, now and then flies off to sit on
 *   the rock arch and preen, and takes off again when you come near (or after a while);
 *   another four circle over the river and sit on the giant tree's branches.
 * Far animals pose less often (every 2nd or 4th frame); a soft shadow lies under each; the
 * camera cannot walk through them.
 */

const g = newGround();

/**
 * The ground the animals walk on: its height, and how wet it is (wet mud by the water: prints
 * sink deeper there, steps splash mud). The jungle's by default; a biome scene puts in its own
 * with `setHerdPlace` before its herd is made.
 */
export interface HerdPlace {
  height: (x: number, z: number) => number;
  wet: (x: number, z: number) => number;
}
const place: HerdPlace = {
  height: (x, z) => heightAt(x, z),
  wet: (x, z) => {
    sample(x, z, g);
    return Math.max(0, Math.min(1, 1 - g.water / 4));
  },
};
export function setHerdPlace(p: HerdPlace): void {
  Object.assign(place, p);
}
const ground = (x: number, z: number) => place.height(x, z);
const wetAt = (x: number, z: number) => place.wet(x, z);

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
  /** Which way it sits on its perch. */
  perchHeading: number;
  acc: number;
  size: Size;
  /** Seconds until it takes off (a startled flock goes one after another); <0: not waiting. */
  delay: number;
}

/** A flock: circles a while, flies off to its perches and sits, takes off when someone comes. */
interface Flock {
  fliers: Flier[];
  mode: 'circle' | 'toPerch' | 'perched';
  t: number;
  /** Seconds of circling, then of sitting. */
  circle: number;
  sit: number;
}

interface Seat {
  x: number;
  y: number;
  z: number;
  heading: number;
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
  families: Family[] = [];
  /** Everyone on foot, all families. */
  private walkers: Member[] = [];
  herd: Family | null = null;
  fliers: Flier[] = [];
  private shadows: InstancedMesh | null = null;
  trees: Group[] = [];
  private time = 0;
  private frameNo = 0;
  flocks: Flock[] = [];
  seats: Seat[] = [];
  /** The feed trees' own look in a biome scene (the jungle's when not set). */
  feedStyle: FeedStyle | undefined;
  private readonly bodies: Body[] = [];
  private disposed = false;
  /** For pictures: everyone holds still (the pose stays as it is). */
  paused = false;

  constructor(private readonly setup: HerdSetup = jungleHerd) {
    this.root.add(this.footprints.mesh);
    this.root.add(this.dust.mesh);
  }

  async load(): Promise<void> {
    const [trex, diplo, ptero, diploYoung, trexYoung] = await Promise.all([
      loadCreature('trex'),
      loadCreature('diplodocus'),
      loadCreature('ptero'),
      loadCreature('diplodocus-young'),
      loadCreature('trex-young'),
    ]);
    if (this.disposed) return;
    this.setup(this, { trex, diplo, ptero, diploYoung, trexYoung });
    this.walkers = this.families.flatMap((f) => f.members);
    this.fliers = this.flocks.flatMap((f) => f.fliers);
    for (const w of this.walkers) this.root.add(w.c.group);
    for (const f of this.fliers) this.root.add(f.c.group);
    this.shadows = shadowMesh(this.walkers.length + this.fliers.length);
    this.root.add(this.shadows);
    herdState.ready = true;
  }

  /**
   * A family on its trail, first to last: the leader `start` of the way along, facing on, the
   * others behind it in line.
   */
  family(
    trail: Trail,
    who: [string, CreatureAsset, number, boolean][],
    o: FamilyOptions,
    start: number,
  ): Family {
    const members: Member[] = who.map(([name, asset, coloring, young], k) => {
      const head = asset.desc.joints.find((j) => j.name === 'head')?.at ?? [0, 1, 1];
      const size = sizeOf(asset);
      // Side steps: the grown ones a little out to either side, the young in the middle.
      const side = young ? 0 : k === 0 ? 0 : k % 4 === 2 ? 2.5 : -2.5;
      return {
        name,
        c: new Creature(asset, coloring, { x: 0, z: 0, heading: 0 }, ground),
        cmd: idleCommand(),
        look: new Vector3(),
        young,
        half: size.len / 2,
        side,
        s: 0,
        feed: [null, null],
        reach: head[2] + head[1] * 0.25,
        state: 'walk',
        acc: 0,
        heavy: asset.desc.gait.heavy,
        size,
      };
    });
    const fam = new Family(trail, members, o);
    const s0 = trail.length * start;
    members.forEach((m, k) => {
      m.s = Math.max(1, s0 - fam.gapOf(k));
      trail.at(m.s, m.side, _p);
      m.c.rig.x = _p.x;
      m.c.rig.z = _p.z;
      m.c.rig.heading = trail.heading(m.s);
      m.c.rig.land(ground);
    });
    return fam;
  }

  /**
   * The herd's feeding trees: at each end of the trail, one beyond the end for the leader there
   * and one beside the trail for each grown one stopping behind it (the young graze).
   */
  plantFeedTrees(fam: Family, asset: CreatureAsset): void {
    const head = asset.desc.joints.find((j) => j.name === 'head')?.at ?? [0, 1, 1];
    const trail = fam.trail;
    for (const dir of [1, -1] as const) {
      const line = fam.lineFor(dir);
      const endNo = dir > 0 ? 1 : 0;
      line.forEach((m, k) => {
        if (m.young) return;
        const s = fam.stopAt(k, dir, line);
        const at = trail.at(s, 0, new Vector3());
        // The way it faces there, and which way the tree stands from it.
        const h = trail.heading(s) + (dir > 0 ? 0 : Math.PI);
        let ux = Math.sin(h);
        let uz = Math.cos(h);
        if (k > 0) {
          // Beside the trail, on the side it walks (right of the way it faces: (uz, -ux)).
          const right = m.side >= 0 ? 1 : -1;
          [ux, uz] = [uz * right, -ux * right];
        }
        // The leaves where the stretched head gets to, the trunk a little beyond.
        const lx = at.x + ux * m.reach;
        const lz = at.z + uz * m.reach;
        const tx = lx + ux * 2.5;
        const tz = lz + uz * 2.5;
        // The other end's tree may stand here already (the turn back): share it.
        const twin = this.trees.find((t) => Math.hypot(t.position.x - tx, t.position.z - tz) < 5);
        if (twin) {
          m.feed[endNo] = new Vector3(lx, ground(lx, lz) + head[1] * 1.3, lz);
          return;
        }
        const leaves = new Vector3(lx, ground(lx, lz) + head[1] * 1.3, lz);
        const foot = ground(tx, tz);
        // A tree tall enough that its low bough is where the head gets to (grown animals, tall trees).
        const low = leaves.y - 1 - foot;
        const tree = feedTree(Math.max(19, low * 1.45), low, 2.5, this.feedStyle);
        tree.position.set(tx, foot - 0.2, tz);
        tree.rotation.y = Math.atan2(-ux, -uz);
        this.trees.push(tree);
        this.root.add(tree);
        m.feed[endNo] = leaves;
      });
    }
  }

  flock(
    asset: CreatureAsset,
    seats: Seat[],
    colorings: number[],
    first: number,
    sky: { cx: number; cz: number; height: number },
    circle: number,
    sit: number,
  ): Flock {
    const stand = asset.desc.joints[0]?.at[1] ?? 0.3;
    const fliers = colorings.map((col, k): Flier => {
      const s = seats[k] ?? { x: 0, z: 0, y: 0, heading: 0 };
      const c = new Creature(asset, col, { x: s.x, z: s.z, heading: s.heading }, this.pteroGround);
      const f = new Flight({
        cx: sky.cx,
        cz: sky.cz,
        radius: 24 + k * 4,
        height: sky.height + (k % 2) * 5,
        speed: 9 + k * 0.4,
        dir: first ? -1 : 1,
        angle: 0,
        seed: (first + k) * 1.7,
      });
      // Seen circling when the scene opens, spread round the circle.
      f.cruiseNow(ground, k * 1.6);
      return {
        name: `ptero-${first + k}`,
        c,
        cmd: idleCommand(),
        look: new Vector3(),
        f,
        perch: new Vector3(s.x, s.y + stand, s.z),
        perchHeading: s.heading,
        acc: 0,
        size: sizeOf(asset),
        delay: -1,
      };
    });
    return { fliers, mode: 'circle', t: 0, circle, sit };
  }

  pteroGround: (x: number, z: number) => number = ground;

  /** For the look test: the flocks sit on their perches at once. */
  perchNow(): void {
    for (const fl of this.flocks) {
      fl.mode = 'perched';
      fl.t = 0;
    }
    for (const f of this.fliers) {
      f.f.state = 'ground';
      f.delay = -1;
      const r = f.c.rig;
      r.x = f.perch.x;
      r.z = f.perch.z;
      r.heading = f.perchHeading;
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
    for (const f of this.families) f.think(dt, cam, this.time, ground);
    // A T-rex's roar carries: the long-necks within earshot take fright.
    for (const f of this.families) {
      const at = f.roared;
      if (!at || !this.herd) continue;
      if (this.herd.members.some((m) => Math.hypot(m.c.rig.x - at.x, m.c.rig.z - at.z) < 80))
        this.herd.scare(at.x, at.z, this.time);
    }
    for (const fl of this.flocks) this.flockThink(fl, dt, cam);
    this.bodies.length = 0;
    let n = 0;
    for (const w of this.walkers) {
      this.pose(w, w.cmd, dt, camera, ground, (e) => {
        this.step(w, e);
      });
      const r = w.c.rig;
      this.bodies.push({ x: r.bodyX, z: r.bodyZ, r: w.heavy ? (w.young ? 2 : 3) : 1 });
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
      // On the arch or a branch the shade falls under it; in the air it fades with height.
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
    a: Member | Flier,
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

  private step(w: Member, e: StepEvent): void {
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
    a: Member | Flier,
    y: number,
    strength: number,
  ): void {
    const sh = this.shadows;
    if (!sh) return;
    const { len, wide, mid } = a.size;
    // Lying on the slope.
    _n.set(ground(x - 1, z) - ground(x + 1, z), 2, ground(x, z - 1) - ground(x, z + 1)).normalize();
    _q.setFromUnitVectors(UP, _n);
    _q2.setFromAxisAngle(UP, heading);
    _q.multiply(_q2);
    _p.set(x + Math.sin(heading) * mid * 0.3, y + 0.05, z + Math.cos(heading) * mid * 0.3);
    _s.set(wide, 1, len * 0.75);
    sh.setMatrixAt(i, _m.compose(_p, _q, _s));
    const s = sh.geometry.getAttribute('aStrength');
    s.setX(i, strength * 0.9);
  }

  /** A flock: circle a while, fly off to the perches and sit, take off when someone comes. */
  private flockThink(flock: Flock, dt: number, cam: Vector3): void {
    flock.t += dt;
    const fliers = flock.fliers;
    if (flock.mode === 'circle' && flock.t > flock.circle) {
      flock.mode = 'toPerch';
      flock.t = 0;
      for (const f of fliers) f.f.land(f.perch);
    } else if (flock.mode === 'toPerch' && fliers.every((f) => f.f.state === 'ground')) {
      flock.mode = 'perched';
      flock.t = 0;
    } else if (flock.mode === 'perched') {
      const p = fliers[0]?.perch;
      const near = p ? cam.distanceTo(p) < 28 : false;
      if (near || flock.t > flock.sit) {
        flock.mode = 'circle';
        flock.t = 0;
        // One after another, as a startled flock does.
        fliers.forEach((f, k) => {
          f.delay = k * 0.18;
        });
      }
    }
    fliers.forEach((f, k) => {
      const cmd = f.cmd;
      Object.assign(cmd, idleCommand());
      const fl = f.f;
      if (f.delay >= 0) {
        f.delay -= dt;
        if (f.delay < 0) fl.takeOff(f.c.rig.x, f.c.rig.groundY, f.c.rig.z, f.c.rig.heading);
      }
      if (fl.update(dt, ground, f.c.rig.jointWorld(0, _p).y)) f.c.rig.land(this.pteroGround);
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
      const t = flock.t + k * 2.3;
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

/** The ready bodies a herd is made of. */
export interface HerdAssets {
  trex: CreatureAsset;
  diplo: CreatureAsset;
  ptero: CreatureAsset;
  diploYoung: CreatureAsset;
  trexYoung: CreatureAsset;
}

/** Puts a place's families, herd and flocks into a herd (see `jungleHerd`). */
export type HerdSetup = (herd: Herd, a: HerdAssets) => void;

/** The jungle's animals (described above the class). */
export function jungleHerd(
  herd: Herd,
  { trex, diplo, ptero, diploYoung, trexYoung }: HerdAssets,
): void {
  const rex = trex.desc.gait.speed;
  herd.families.push(
    herd.family(
      new Trail(REX_TRAIL),
      [
        ['rex-stream', trex, 0, false],
        ['rex-young', trexYoung, 0, true],
      ],
      { speed: rex, eats: false, roars: true, shy: false, margin: 4 },
      0.35,
    ),
    herd.family(
      new Trail(LAVA_TRAIL),
      [['rex-volcano', trex, 2, false]],
      { speed: rex, eats: false, roars: true, shy: false, margin: 4 },
      0.35,
    ),
  );
  herd.herd = herd.family(
    new Trail(DIPLO_TRAIL),
    [
      ['diplodocus', diplo, 0, false],
      ['diplodocus-young-1', diploYoung, 0, true],
      ['diplodocus-2', diplo, 0, false],
      ['diplodocus-young-2', diploYoung, 0, true],
      ['diplodocus-3', diplo, 0, false],
    ],
    { speed: diplo.desc.gait.speed, eats: true, roars: false, shy: true, margin: 3 },
    0.62,
  );
  herd.families.push(herd.herd);
  herd.plantFeedTrees(herd.herd, diplo);
  jungleFlocks(herd, ptero);
}

/**
 * Two flocks of four: one circles over the clearing and sits on the rock arch, the other
 * circles over the river and sits on the giant tree's branches.
 */
function jungleFlocks(herd: Herd, asset: CreatureAsset): void {
  // The arch's top, found by casting down onto its shape.
  const arch = new Mesh(archGeometry());
  const ray = new Raycaster();
  const ca = Math.cos(ARCH.yaw);
  const sa = Math.sin(ARCH.yaw);
  const archSeats: Seat[] = [];
  for (let k = 0; k < 4; k++) {
    const along = (k - 1.5) * 1.9;
    const depth = (k % 2 ? 0.6 : -0.6) * 1.5;
    const x = ARCH.x + along * ca + depth * sa;
    const z = ARCH.z - along * sa + depth * ca;
    ray.set(_p.set(x, 400, z), _n.set(0, -1, 0));
    const hit = ray.intersectObject(arch)[0];
    archSeats.push({
      x,
      z,
      y: hit ? hit.point.y : ground(x, z) + 60,
      heading: ARCH.yaw + Math.PI / 2,
    });
  }
  arch.geometry.dispose();
  const treeSeats = giantSeats(4);
  herd.seats = [...archSeats, ...treeSeats];
  const seats = herd.seats;
  herd.pteroGround = (x: number, z: number) => {
    for (const s of seats) if ((x - s.x) ** 2 + (z - s.z) ** 2 < 1.6) return s.y;
    return ground(x, z);
  };
  herd.flocks.push(
    herd.flock(asset, archSeats, [2, 0, 2, 0], 0, { cx: 40, cz: 10, height: 30 }, 55, 40),
    herd.flock(asset, treeSeats, [0, 0, 2, 0], 4, { cx: 0, cz: 178, height: 26 }, 45, 50),
  );
}
