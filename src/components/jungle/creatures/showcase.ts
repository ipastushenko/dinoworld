import {
  BufferAttribute,
  CircleGeometry,
  Color,
  type Scene,
  type WebGLRenderer,
  Group,
  Mesh,
  MeshLambertMaterial,
  BufferGeometry,
  Float32BufferAttribute,
  Vector3,
  type Camera,
} from 'three';

import { patchLight } from '../jungleLight';
import { state } from '../jungleState';

import { bodyOf, type BodyId } from './allBodies';
import { Creature } from './creature';
import { loadCreature, type CreatureAsset } from './creatureAsset';
import { syncCreatureLight } from './creatureMaterial';
import { Dust } from './dust';
import { Flight } from './flight';
import { Footprints } from './footprints';
import { leafBranch } from './leafBranch';
import { idleCommand, type Command, type StepEvent } from './motion';
import { swimBeat, swimDip } from './swim';
import { extent } from './warp';

/**
 * The dinosaur showcase (?scene=jungle&creature=trex|diplodocus|ptero): one animal close up on
 * a round patch of earth (half of it wet mud, for the prints), lit by the scene's time of day.
 * It can stand, walk round in a circle (leaving footprints), roar, or look at the camera; the
 * colouring can be switched between its three.
 */

export type Motion = 'stand' | 'walk' | 'eat' | 'fly' | 'preen' | 'roar' | 'look' | 'swim';
/**
 * What each animal can show: the long-necked one also eats leaves from a branch; the
 * pterodactyls fly (all three of the flock) and preen their wings.
 */
const KNOWN_MOTIONS: Record<string, readonly Motion[]> = {
  trex: ['stand', 'walk', 'roar', 'look'],
  diplodocus: ['stand', 'walk', 'eat', 'roar', 'look'],
  ptero: ['stand', 'walk', 'fly', 'preen', 'roar', 'look'],
};

/** What an animal can show: fliers fly and preen; tall long-necks also eat from a branch. */
export function motionsOf(id: BodyId): readonly Motion[] {
  const known = KNOWN_MOTIONS[id];
  if (known) return known;
  const d = bodyOf(id);
  if (d.water) return ['swim', 'roar', 'look'];
  if (d.gait.swim) return ['stand', 'walk', 'swim', 'roar', 'look'];
  if (d.gait.wings) return ['stand', 'walk', 'fly', 'preen', 'roar', 'look'];
  const head = d.joints.find((j) => j.name === d.gait.head)?.at[1] ?? 0;
  const hip = d.joints[0]?.at[1] ?? 1;
  return head > hip * 1.6 && d.gait.legs.length === 4
    ? ['stand', 'walk', 'eat', 'roar', 'look']
    : ['stand', 'walk', 'roar', 'look'];
}

const KNOWN_VIEW: Record<string, { dist: number; circle: number; patch: number }> = {
  trex: { dist: 17, circle: 9, patch: 16 },
  diplodocus: { dist: 34, circle: 15, patch: 24 },
  ptero: { dist: 3.0, circle: 1.2, patch: 3.3 },
};

/** How far the camera stands, the walking circle, how big the patch is: by the animal's size. */
export function viewOf(id: BodyId): { dist: number; circle: number; patch: number } {
  const known = KNOWN_VIEW[id];
  if (known) return known;
  const { length, height } = extent(bodyOf(id));
  const size = Math.max(length * 0.9, height * 2);
  return { dist: size * 1.4 + 0.5, circle: size * 0.7, patch: size * 1.3 };
}

const GRASS = new Color('#5e8f3a');
const EARTH = new Color('#9b7a52');
const MUD = new Color('#5a4630');

function polarGrid(radius: number, rings: number, sides: number): BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const r = radius * (i / rings) ** 2.6;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export class Show {
  readonly root = new Group();
  readonly footprints: Footprints;
  readonly dust = new Dust();
  private branch: Group | null = null;
  private readonly headRest = new Vector3();
  /** Pterodactyls come as a flock of three (the others in the other two colourings). */
  private flock: Creature[] = [];
  private flights: Flight[] = [];
  private readonly followCmd: Command = idleCommand();
  /** One just landed: its own small steps while it settles. */
  private readonly settleCmd: Command = idleCommand();
  private readonly wingAt = new Vector3();
  private readonly bodyAt = new Vector3();
  private readonly flockLook = [new Vector3(), new Vector3()];
  creature: Creature | null = null;
  species: BodyId = 'trex';
  motion: Motion = 'stand';
  coloring = 0;
  time = 0;
  ready = false;
  private loading = 0;
  private motionStart = 0;
  private compiled = '';
  private readonly focusAt = new Vector3();
  private readonly headAt = new Vector3();
  private groundMesh: Mesh | null = null;
  /** The pond's surface, for swimmers; and where the swimmer is on its round. */
  private readonly water: Mesh;
  private waterY = 0;
  private swimAngle = 0;
  private readonly swimPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, flap: 0, amp: 1 };
  private readonly cmd: Command = idleCommand();
  /** The camera's circle round the animal: angle, height angle, distance. */
  readonly orbit = { az: 0.9, el: 0.18, dist: viewOf('trex').dist };
  private readonly lookAt = new Vector3();
  private scale = 1;

  constructor() {
    this.water = new Mesh(
      new CircleGeometry(1, 64).rotateX(-Math.PI / 2),
      new MeshLambertMaterial({
        color: '#3a7a9a',
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    this.water.visible = false;
    this.water.renderOrder = 2;
    this.root.add(this.water);
    this.footprints = new Footprints(this.ground, this.wetAt);
    this.root.add(this.footprints.mesh);
    this.root.add(this.dust.mesh);
  }

  /** Gentle bumps, scaled to the animal. */
  readonly ground = (x: number, z: number): number => {
    const s = this.scale;
    return 0.1 * s * Math.sin((x / s) * 0.17) * Math.cos((z / s) * 0.13);
  };

  /** Wet mud on the east half of the patch. */
  readonly wetAt = (x: number, z: number): number => {
    const r = Math.hypot(x, z) / (viewOf(this.species).patch * 1.0);
    return Math.max(0, Math.min(1, (x / this.scale) * 0.6)) * (r < 1 ? 1 : 0);
  };

  private buildGround(): void {
    if (this.groundMesh) {
      this.root.remove(this.groundMesh);
      this.groundMesh.geometry.dispose();
    }
    const patch = viewOf(this.species).patch;
    // Rings, dense near the animal and sparse far out; wide enough for its edge to hide in
    // the haze.
    const g = polarGrid(Math.max(patch * 40, 700), 110, 160);
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, this.ground(x, z));
      const r = Math.hypot(x, z) / patch;
      const edge = Math.min(1, Math.max(0, (r - 0.85) / 0.3));
      c.copy(EARTH)
        .lerp(MUD, this.wetAt(x, z) * (1 - edge))
        .lerp(GRASS, edge);
      c.multiplyScalar(0.93 + 0.07 * Math.sin(x * 3.1 + z * 2.3));
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new MeshLambertMaterial({ vertexColors: true });
    m.customProgramCacheKey = () => 'jungle-show-ground';
    m.onBeforeCompile = (shader) => {
      patchLight(shader, { canopy: false });
    };
    this.groundMesh = new Mesh(g, m);
    this.root.add(this.groundMesh);
  }

  async setSpecies(
    id: BodyId,
    coloring: number,
    load: (id: BodyId) => Promise<CreatureAsset> = loadCreature,
  ): Promise<void> {
    const token = ++this.loading;
    this.species = id;
    this.ready = false;
    this.orbit.dist = viewOf(id).dist;
    const asset = await load(id);
    if (token !== this.loading) return;
    if (this.creature) {
      this.root.remove(this.creature.group);
      this.creature.dispose();
    }
    for (const f of this.flock) {
      this.root.remove(f.group);
      f.dispose();
    }
    this.flock = [];
    this.flights = [];
    // The ptero lives at its own small scale; the land's bumps follow the animal's size.
    this.scale = viewOf(id).patch / 16;
    this.buildGround();
    const circle = viewOf(id).circle;
    this.creature = new Creature(asset, coloring, { x: 0, z: 0, heading: 0 }, this.ground);
    this.coloring = coloring;
    this.root.add(this.creature.group);
    this.compiled = '';
    // Start on the walking circle, facing along it, so "walk" goes round the patch.
    this.creature.rig.x = circle;
    this.creature.rig.z = 0;
    this.creature.rig.heading = Math.PI;
    // Swimmers get a pond: its surface over the patch, deep enough to swim under.
    // (Shown for sea animals, and for the others while they swim.)
    this.waterY = viewOf(id).patch * 0.14;
    this.water.position.y = this.waterY;
    this.water.scale.setScalar(viewOf(id).patch * 1.15);
    if (asset.desc.gait.wings) {
      // A flier comes with two more of its kind; their rounds are measured by its size.
      const k = viewOf(id).patch / 3.3;
      const spots: [number, number][] = [
        [circle + 0.68 * k, 0.82 * k],
        [circle - 0.52 * k, -0.9 * k],
      ];
      this.flock = spots.map(
        ([x, z], i) =>
          new Creature(
            asset,
            (coloring + 1 + i) % 3,
            { x, z, heading: Math.PI - 0.3 },
            this.ground,
          ),
      );
      for (const f of this.flock) this.root.add(f.group);
      // One circle each, wider or narrower, all turning together.
      this.flights = [
        [2.7, 1.5, 0],
        [3.4, 1.9, 2],
        [2.1, 1.2, 4],
      ].map(
        ([radius = 2.7, height = 1.5, seed = 0]) =>
          new Flight({
            cx: 0,
            cz: 0,
            radius: radius * k,
            height: height * k,
            speed: radius * k * 1.1,
            dir: 1,
            angle: 0,
            seed,
          }),
      );
    }
    this.setMotion(this.motion);
  }

  setMotion(m: Motion): void {
    if (m !== this.motion) this.motionStart = this.time;
    const can = motionsOf(this.species);
    this.motion = can.includes(m) ? m : (can[0] ?? 'stand');
    this.water.visible = this.motion === 'swim' || !!this.creature?.asset.desc.water;
    this.placeBranch();
    // The flock takes off together, and lands together when asked for anything else.
    const all = this.members();
    this.flights.forEach((f, i) => {
      const r = all[i]?.rig;
      if (!r) return;
      if (this.motion === 'fly') f.takeOff(r.x, 0, r.z, r.heading);
      else f.land();
    });
    if (this.motion === 'fly')
      this.orbit.dist = Math.max(this.orbit.dist, viewOf(this.species).dist * 2.4);
  }

  /** The branch hangs up ahead of the head, out of reach until the neck stretches. */
  private placeBranch(): void {
    const c = this.creature;
    const eat = this.motion === 'eat' && c !== null;
    if (eat && !this.branch) {
      this.branch = leafBranch(viewOf(this.species).patch / 24);
      this.root.add(this.branch);
    }
    if (!this.branch) return;
    this.branch.visible = eat;
    if (!eat) return;
    const d = c.asset.desc;
    const head = d.joints.find((j) => j.name === 'head')?.at ?? [0, 1, 1];
    const r = c.rig;
    const ahead = head[2] + head[1] * 0.25;
    this.headRest.set(
      r.x + Math.sin(r.heading) * ahead,
      r.groundY + head[1] * 1.3,
      r.z + Math.cos(r.heading) * ahead,
    );
    this.branch.position.copy(this.headRest);
    // The lowest leaves just where the stretched head gets to.
    this.branch.position.y -= viewOf(this.species).patch / 24;
  }

  setOrbit(az: number, el: number, dist?: number): void {
    this.orbit.az = az;
    this.orbit.el = Math.max(-0.05, Math.min(1.3, el));
    if (dist !== undefined) this.orbit.dist = dist;
  }

  /** Dragging turns the camera round; the wheel brings it closer or farther. */
  turnView(dx: number, dy: number): void {
    this.setOrbit(this.orbit.az - dx * 0.006, this.orbit.el + dy * 0.005);
  }

  zoom(out: boolean): void {
    const base = viewOf(this.species).dist;
    this.orbit.dist = Math.max(
      base * 0.3,
      Math.min(base * 2.5, this.orbit.dist * (out ? 1.1 : 0.9)),
    );
  }

  setColoring(i: number): void {
    this.coloring = i;
    this.creature?.setColoring(i);
    this.flock.forEach((f, k) => {
      f.setColoring((i + 1 + k) % 3);
    });
  }

  private members(): Creature[] {
    return this.creature ? [this.creature, ...this.flock] : [];
  }

  /**
   * Where to preen: the middle of the folded forearm on one side (within the neck's reach),
   * swapping sides every few seconds.
   */
  private wingPoint(c: Creature, t: number, out: Vector3): Vector3 {
    const d = c.asset.desc;
    const side = Math.floor(t / 3.5) % 2 === 0 ? 'L' : 'R';
    const el = d.joints.findIndex((j) => j.name === `elbow${side}`);
    const wr = d.joints.findIndex((j) => j.name === `wrist${side}`);
    c.rig.jointWorld(el, out);
    c.rig.jointWorld(wr, this.wingAt);
    return out.lerp(this.wingAt, 0.6);
  }

  /** The point the camera circles: the animal's chest. */
  focus(out: Vector3): Vector3 {
    const c = this.creature;
    if (!c) return out.set(0, 1, 0);
    const d = c.asset.desc;
    const chest = d.joints.findIndex((j) => j.name === 'chest');
    const head = d.joints.findIndex((j) => j.name === 'head');
    c.rig.jointWorld(chest, out);
    out.y -= (d.joints[chest]?.at[1] ?? 1) * 0.1;
    // Coming close, the camera turns from the chest to the face.
    const near =
      1 - Math.min(1, Math.max(0, (this.orbit.dist / viewOf(this.species).dist - 0.3) / 0.45));
    if (near > 0) out.lerp(c.rig.jointWorld(head, this.headAt), near);
    return out;
  }

  /** Each frame: the animal, the light on it, the camera round it, shaders for a new one. */
  frame(dt: number, camera: Camera, gl: WebGLRenderer, scene: Scene): void {
    syncCreatureLight();
    this.update(dt, camera);
    const f = this.focus(this.focusAt);
    const o = this.orbit;
    const ce = Math.cos(o.el);
    camera.position.set(
      f.x + Math.sin(o.az) * ce * o.dist,
      f.y + Math.sin(o.el) * o.dist,
      f.z + Math.cos(o.az) * ce * o.dist,
    );
    camera.lookAt(f);
    state.view.x = camera.position.x;
    state.view.y = camera.position.y;
    state.view.z = camera.position.z;
    // Build every shader of a new animal before calling it ready.
    if (this.creature && this.compiled !== this.species) {
      this.compiled = this.species;
      this.ready = false;
      const id = this.species;
      // Its hidden parts too (the far body), so nothing is built late.
      const c = this.creature;
      c.warmup(true);
      void gl.compileAsync(scene, camera).then(() => {
        c.warmup(false);
        if (this.species === id) this.ready = true;
      });
    }
  }

  update(dt: number, camera: Camera): void {
    this.time += dt;
    const c = this.creature;
    this.footprints.update(this.time);
    this.dust.update(this.time);
    if (!c) return;
    const g = c.asset.desc.gait;
    const cmd = this.cmd;
    Object.assign(cmd, idleCommand());
    if (this.motion === 'walk') {
      cmd.speed = g.speed;
      cmd.turn = g.speed / viewOf(this.species).circle;
    } else if (this.motion === 'swim') {
      // Round the pond under the surface, rowing; rising and dipping a little.
      const r = viewOf(this.species).circle;
      const d = c.asset.desc;
      this.swimAngle += (dt * g.speed * 1.2) / r;
      const a = this.swimAngle;
      const p = this.swimPose;
      p.x = Math.cos(a) * r;
      p.z = Math.sin(a) * r;
      const dip = swimDip(d, this.time, 0);
      p.y = this.waterY - d.thickRef * 0.9 + Math.sin(this.time * 0.7) * d.thickRef * 0.15 + dip.dy;
      p.yaw = Math.atan2(-Math.sin(a), Math.cos(a));
      p.pitch = Math.cos(this.time * 0.7) * 0.06 - dip.pitch;
      // Banking into the turn.
      p.roll = -0.22;
      p.flap = this.time * swimBeat(d);
      p.amp = 1;
      cmd.air = p;
    } else if (this.motion === 'look') {
      cmd.look = this.lookAt.copy(camera.position);
      cmd.brow = 0.6;
    } else if (this.motion === 'eat') {
      // Reaching up into the branch and chewing; now and then a glance at the camera
      // (it keeps chewing).
      const t = (this.time - this.motionStart) % 8;
      const glance = t > 5.5 && t < 7.2;
      cmd.look = glance ? this.lookAt.copy(camera.position) : this.lookAt.copy(this.headRest);
      cmd.brow = glance ? 0.5 : 0;
      cmd.jaw = 0.18 + 0.18 * Math.sin(this.time * 6.5);
    } else if (this.motion === 'preen') {
      this.preen(cmd, c, this.time - this.motionStart, this.lookAt);
    } else if (this.motion === 'roar') {
      // Crouch and frown, then the roar with the mouth wide open, then rest; again.
      const t = (this.time - this.motionStart) % 5;
      cmd.look = this.lookAt.copy(camera.position);
      if (t < 0.8) {
        cmd.crouch = 1;
        cmd.brow = -1;
      } else if (t < 2.6) {
        // The head goes up and forward into the roar.
        cmd.look = this.lookAt.copy(camera.position);
        this.lookAt.y += this.orbit.dist * 0.8;
        cmd.crouch = 0.5;
        cmd.jaw = 1;
        cmd.brow = -1;
      }
    }
    // A sea animal never stands on land: roaring or looking, it hangs in the water where it
    // is, rowing slowly (the roar comes up to the surface).
    if (!cmd.air && c.asset.desc.water) {
      const d = c.asset.desc;
      const p = this.swimPose;
      p.x = c.rig.x;
      p.z = c.rig.z;
      p.y = this.waterY - d.thickRef * (this.motion === 'roar' ? 0.35 : 0.9);
      p.yaw = c.rig.heading;
      p.pitch = Math.sin(this.time * 0.6) * 0.04;
      p.roll = 0;
      p.flap = this.time * swimBeat(d) * 0.5;
      p.amp = 0.35;
      cmd.air = p;
    }
    const onStep = (e: StepEvent) => {
      this.footprints.add(e.leg.print, e.x, e.z, e.yaw, e.leg.printSize, e.side, this.time);
      // Heavy feet throw up dust, or mud where it is wet.
      // Not from the little shuffles of coming to a stop.
      if (g.heavy && e.force > 0.4) {
        const wet = this.wetAt(e.x, e.z) > 0.5;
        const size = e.leg.printSize * 1.5 * (0.5 + 0.5 * e.force);
        this.dust.add(e.x, this.ground(e.x, e.z), e.z, size, wet, this.time);
      }
    };
    this.members().forEach((m, i) => {
      let k = cmd;
      if (i > 0) {
        // The rest of the flock does what the leader does (walking side by side on their own
        // circles, squawking, looking), and preens its own wings.
        k = this.followCmd;
        Object.assign(k, cmd);
        if (this.motion === 'preen') {
          this.preen(
            k,
            m,
            this.time - this.motionStart + i * 1.3,
            this.flockLook[i - 1] ?? this.bodyAt,
          );
        }
      }
      const f = this.flights[i];
      if (f) {
        if (f.update(dt, this.ground, m.rig.jointWorld(0, this.bodyAt).y)) m.rig.land(this.ground);
        if (f.state !== 'ground') {
          k.speed = 0;
          k.turn = 0;
          k.crouch = Math.max(k.crouch, f.crouch);
          k.air = f.flying ? f.pose : null;
        } else if (f.settling > 0) {
          const st = f.settleSteps();
          k = Object.assign(this.settleCmd, k, { speed: st.speed, turn: st.turn });
        }
      }
      m.update(dt, k, this.ground, camera, onStep);
    });
  }

  /** Sitting low, the head turned to a wing, nibbling it clean. */
  private preen(k: Command, c: Creature, t: number, out: Vector3): void {
    k.look = this.wingPoint(c, t, out);
    k.crouch = 0.6;
    k.bend = 1;
    const nibble = Math.sin(t * 2.2) > 0 ? 1 : 0;
    k.jaw = nibble * (0.25 + 0.25 * Math.sin(t * 14));
  }
}
