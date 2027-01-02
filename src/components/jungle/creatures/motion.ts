import { Quaternion, Vector3, type Bone } from 'three';

import { jointIndex, type CreatureDesc, type Leg } from './species';

/**
 * The procedural motion engine: no ready-made clips, everything is worked out each frame.
 * - Walking: each foot is planted on the ground and stays there while the body moves on, then
 *   swings in an arc to the next spot (ahead of the body, where it will be). Planting a foot
 *   reports a step (footprints, dust).
 * - Legs bend by two-bone IK: the knee goes where it must for the foot to reach its spot.
 * - The body bobs with the steps and rolls toward the leg it stands on; it tilts with slopes.
 * - The tail and the neck lag behind the body on springs (turns make the tail swing out).
 * - The head turns to look (at the camera or around), the jaw opens, brows rise and fall,
 *   the chest breathes, the eyes blink and glance.
 * All maths uses preallocated vectors: nothing is created per frame.
 */

export interface Command {
  /** Forward speed (m/s) and turning (rad/s). */
  speed: number;
  turn: number;
  /** A point to look at (null: look around). */
  look: Vector3 | null;
  /** 0..1 each. */
  jaw: number;
  crouch: number;
  /** -1 angry (down) .. 1 surprised (up). */
  brow: number;
  /** Flying: where the body is and how the wings beat (null: on the ground). */
  air: AirPose | null;
  /**
   * 0..1: how far the neck may bend round to `look` (1: back over the shoulder, as a bird
   * preening its wing; 0: an ordinary glance).
   */
  bend: number;
}

/** A flier's body in the air, set by its flight path each frame. */
export interface AirPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** The wingbeat's phase (radians) and size (0 gliding .. 1 full beats). */
  flap: number;
  amp: number;
}

export const idleCommand = (): Command => ({
  speed: 0,
  turn: 0,
  look: null,
  jaw: 0,
  crouch: 0,
  brow: 0,
  air: null,
  bend: 0,
});

export interface StepEvent {
  leg: Leg;
  x: number;
  z: number;
  yaw: number;
  /** +1 left, -1 right. */
  side: number;
  /**
   * How hard the foot came down, 0..1: a full stride at walking pace is 1; the small steps
   * of settling after a stop (short and slow) are near 0.
   */
  force: number;
}

export type Ground = (x: number, z: number) => number;

interface LegState {
  leg: Leg;
  hip: number;
  knee: number;
  ankle: number;
  foot: number;
  toe: number;
  /** Rest offsets in the body frame (from the pelvis, on the ground). */
  restX: number;
  restZ: number;
  /** The foot's height, and the heel and toe from the foot (body frame). */
  footY: number;
  ankleOff: Vector3;
  toeOff: Vector3;
  fold: number;
  l1: number;
  l2: number;
  side: number;
  planted: Vector3;
  from: Vector3;
  pos: Vector3;
  stance: boolean;
  /** Standing still at its rest spot (no steps until the body moves). */
  parked: boolean;
}

const UP = new Vector3(0, 1, 0);
const X_AXIS = new Vector3(1, 0, 0);
const Z_AXIS = new Vector3(0, 0, 1);
const ZERO = new Vector3();
const _q = new Quaternion();
const _q2 = new Quaternion();
const _v = new Vector3();
const _v2 = new Vector3();
const _v3 = new Vector3();
const _hip = new Vector3();
const _knee = new Vector3();
const _ankle = new Vector3();
const _foot = new Vector3();
const _toe = new Vector3();
const _fwd = new Vector3();
const _pole = new Vector3();

/** How much longer than its natural step an animal strides when it hurries (the leg's reach). */
export const STRIDE_MAX = 1.8;
/** The quickest step cycle, as a multiple of the natural walking one. */
export const CADENCE_MAX = 3;
/** The shortest share of a cycle a foot stands (a gallop: all feet in the air for a moment). */
export const DUTY_MIN = 0.25;

export interface GaitNow {
  stride: number;
  duty: number;
}

const _gait: GaitNow = { stride: 0, duty: 0 };

/**
 * The step at a given pace: an animal hurrying takes longer steps (up to its leg's reach) and
 * quicker ones (up to CADENCE_MAX its walking rate). Past that the steps stretch further and
 * each foot stands for a shorter time, so the foot on the ground never has to reach further
 * than a long natural step: a trot, then a gallop. A mount carrying the explorer at a ride's
 * speed goes this way instead of whirling its legs.
 */
export function gaitFor(
  g: { stride: number; speed: number; duty: number },
  pace: number,
  out: GaitNow,
): GaitNow {
  const r = Math.abs(pace) / g.speed;
  let stride = g.stride * clamp(Math.sqrt(r), 1, STRIDE_MAX);
  const cadenceMax = (CADENCE_MAX * g.speed) / g.stride;
  if (Math.abs(pace) / stride > cadenceMax) stride = Math.abs(pace) / cadenceMax;
  // The body goes stride × duty while a foot stands: no more than a long natural step.
  const stanceMax = g.stride * g.duty * STRIDE_MAX;
  out.stride = stride;
  out.duty = clamp(Math.min(g.duty, stanceMax / stride), Math.min(DUTY_MIN, g.duty), g.duty);
  return out;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export class Rig {
  x: number;
  z: number;
  heading: number;
  speed = 0;
  turn = 0;
  /** 0..1 how much the body is walking (for bob and sway). */
  walking = 0;
  phase = 0;
  /** The step's length and the share of it a foot stands, fitted to the speed (see gaitFor). */
  stride = 0;
  duty = 0;
  time = Math.random() * 100;
  /** Eye controls for the eye shader. */
  blink = 0;
  readonly eyeLook = { yaw: 0, pitch: 0 };

  private readonly d: CreatureDesc;
  private readonly bones: Bone[];
  private readonly parent: Int32Array;
  private readonly bind: Vector3[];
  /** World rotation and position of every bone this frame. */
  private readonly wq: Quaternion[];
  private readonly wp: Vector3[];
  private readonly legs: LegState[];
  private readonly spine: number[];
  private readonly neck: number[];
  private readonly head: number;
  private readonly jaw: number;
  private readonly brows: number[];
  private readonly tail: number[];
  private readonly paddles: number[][];
  /** A body that waves as it swims: the wave starts this many bones ahead of the tail. */
  private readonly swimLead: number;
  private readonly tailYaw: Float64Array;
  private readonly child: Int32Array;
  private readonly hipHeight: number;
  private readonly browStep: number;
  private lookYaw = 0;
  private bendNow = 0;
  private lookPitch = 0;
  private jawNow = 0;
  private crouchNow = 0;
  private browNow = 0;
  private nextBlink = 2;
  /** Blending the whole pose when a flier takes off or lands. */
  private readonly lastQ: Quaternion[];
  private readonly fromQ: Quaternion[];
  private readonly lastRoot = new Vector3();
  private readonly fromRoot = new Vector3();
  private blendT = 1;
  private wasAir = false;
  private readonly wing: number[][];

  constructor(
    d: CreatureDesc,
    bones: Bone[],
    x: number,
    z: number,
    heading: number,
    ground: Ground,
  ) {
    this.d = d;
    this.bones = bones;
    this.x = x;
    this.z = z;
    this.heading = heading;
    const n = d.joints.length;
    this.parent = new Int32Array(n);
    this.child = new Int32Array(n).fill(-1);
    this.bind = d.joints.map((j) => new Vector3(j.at[0], j.at[1], j.at[2]));
    d.joints.forEach((j, i) => {
      const pi = j.parent ? jointIndex(d, j.parent) : -1;
      this.parent[i] = pi;
      if (pi >= 0 && (this.child[pi] ?? -1) < 0) this.child[pi] = i;
    });
    this.wq = d.joints.map(() => new Quaternion());
    this.wp = d.joints.map(() => new Vector3());
    const g = d.gait;
    const pelvis = this.bind[0] ?? new Vector3();
    this.hipHeight = pelvis.y;
    this.spine = g.spine.map((s) => jointIndex(d, s));
    this.neck = g.neck.map((s) => jointIndex(d, s));
    this.head = jointIndex(d, g.head);
    this.jaw = jointIndex(d, g.jaw);
    this.brows = g.brows.map((s) => jointIndex(d, s));
    this.tail = g.tail.map((s) => jointIndex(d, s));
    this.paddles = (g.swim?.paddles ?? []).map((pair) => pair.map((n) => jointIndex(d, n)));
    this.swimLead = g.swim?.style === 'wave' ? 2 : 0;
    this.tailYaw = new Float64Array(this.tail.length).fill(heading);
    this.browStep = (d.eyes[0]?.r ?? 0.1) * 0.45;
    this.legs = g.legs.map((leg) => {
      const hip = jointIndex(d, leg.hip);
      const knee = jointIndex(d, leg.knee);
      const ankle = jointIndex(d, leg.ankle);
      const foot = jointIndex(d, leg.foot);
      const toe = jointIndex(d, leg.toe);
      const b = (i: number) => this.bind[i] ?? new Vector3();
      const st = leg.stand;
      const s: LegState = {
        leg,
        hip,
        knee,
        ankle,
        foot,
        toe,
        restX: st ? st.foot[0] : b(foot).x - pelvis.x,
        restZ: st ? st.foot[2] : b(foot).z - pelvis.z,
        footY: st ? st.foot[1] : b(foot).y,
        ankleOff: st ? new Vector3(...st.ankle) : new Vector3().subVectors(b(ankle), b(foot)),
        toeOff: st ? new Vector3(...st.toe) : new Vector3().subVectors(b(toe), b(foot)),
        fold: leg.fold ? jointIndex(d, leg.fold) : -1,
        l1: b(hip).distanceTo(b(knee)),
        l2: b(knee).distanceTo(b(ankle)),
        side: (st ? st.foot[0] : b(foot).x) >= 0 ? 1 : -1,
        planted: new Vector3(),
        from: new Vector3(),
        pos: new Vector3(),
        stance: true,
        parked: true,
      };
      this.restSpot(s, x, z, heading, ground, s.planted);
      s.pos.copy(s.planted);
      return s;
    });
    this.lastQ = d.joints.map(() => new Quaternion());
    this.fromQ = d.joints.map(() => new Quaternion());
    const w = g.wings;
    this.wing = w
      ? [w.shoulders, w.elbows, w.fingers, w.hips, w.knees].map((pair) =>
          pair.map((n) => jointIndex(d, n)),
        )
      : [];
  }

  /** Back on the ground after a flight: every foot down where it rests. */
  land(ground: Ground): void {
    for (const s of this.legs) {
      this.restSpot(s, this.x, this.z, this.heading, ground, s.planted);
      s.pos.copy(s.planted);
      s.stance = true;
      s.parked = true;
    }
    this.speed = 0;
    this.turn = 0;
    this.walking = 0;
  }

  /** Where a leg's foot rests for a body at (x, z, heading). */
  private restSpot(s: LegState, x: number, z: number, h: number, ground: Ground, out: Vector3) {
    const c = Math.cos(h);
    const sn = Math.sin(h);
    out.x = x + s.restX * c + s.restZ * sn;
    out.z = z - s.restX * sn + s.restZ * c;
    out.y = ground(out.x, out.z);
    return out;
  }

  /**
   * Stepping in place (the parent moves the body over the land): the body goes back to the
   * origin and the feet on the ground go back with the land, as on a treadmill, so they stay
   * where they stood on the land instead of being carried along and thrown ever further ahead.
   */
  rebase(): void {
    const x = this.x;
    const z = this.z;
    for (const s of this.legs) {
      s.planted.x -= x;
      s.planted.z -= z;
      s.from.x -= x;
      s.from.z -= z;
      s.pos.x -= x;
      s.pos.z -= z;
    }
    this.x = 0;
    this.z = 0;
    this.heading = 0;
  }

  update(dt: number, cmd: Command, ground: Ground, onStep?: (e: StepEvent) => void): void {
    const d = this.d;
    const g = d.gait;
    this.time += dt;
    // ----- moving the body -----
    this.speed += (cmd.speed - this.speed) * ease(2.5, dt);
    this.turn += (cmd.turn - this.turn) * ease(3, dt);
    this.heading = wrap(this.heading + this.turn * dt);
    const sh = Math.sin(this.heading);
    const ch = Math.cos(this.heading);
    this.x += sh * this.speed * dt;
    this.z += ch * this.speed * dt;
    this.walking += (Math.min(1, Math.abs(this.speed) / g.speed) - this.walking) * ease(3, dt);
    // A flier in the air: its path says where it is; no steps.
    const air = cmd.air;
    if (air) {
      this.x = air.x;
      this.z = air.z;
      this.heading = air.yaw;
      this.speed = 0;
      this.turn = 0;
      this.walking = 0;
    }

    if (!air) {
      // ----- the step cycle -----
      // Standing still, each foot that is down near its rest spot parks; the others finish
      // their step. When all are parked, the cycle stops.
      const settle = g.speed * 0.6;
      const pace = Math.max(Math.abs(this.speed), settle);
      gaitFor(g, pace, _gait);
      if (this.stride === 0) {
        this.stride = _gait.stride;
        this.duty = _gait.duty;
      }
      this.stride += (_gait.stride - this.stride) * ease(3, dt);
      this.duty += (_gait.duty - this.duty) * ease(3, dt);
      const stride = this.stride;
      const duty = this.duty;
      const lift = g.lift * Math.min(1.6, stride / g.stride);
      const moving = Math.abs(this.speed) > 0.05 || Math.abs(this.turn) > 0.05;
      let allParked = true;
      for (const s of this.legs) {
        this.restSpot(s, this.x, this.z, this.heading, ground, _v);
        const near = _v.distanceTo(s.planted) < g.stride * 0.22;
        if (moving || !near) s.parked = false;
        else if (s.stance) s.parked = true;
        if (!s.parked) allParked = false;
      }
      if (!allParked) this.phase = (this.phase + (dt * pace) / stride) % 1;
      const cycle = stride / pace;
      for (const s of this.legs) {
        const lp = (this.phase + s.leg.phase) % 1;
        const stance = s.parked || lp < duty;
        if (stance && !s.stance) {
          // The foot comes down: plant it where the swing aimed, and tell the world.
          const len = Math.hypot(s.pos.x - s.from.x, s.pos.z - s.from.z);
          s.planted.copy(s.pos);
          s.planted.y = ground(s.planted.x, s.planted.z);
          const force =
            Math.min(1, len / (stride * 0.6)) * Math.min(1, Math.abs(this.speed) / (g.speed * 0.5));
          onStep?.({
            leg: s.leg,
            x: s.planted.x,
            z: s.planted.z,
            yaw: this.heading,
            side: s.side,
            force,
          });
        } else if (!stance && s.stance) {
          s.from.copy(s.planted);
        }
        s.stance = stance;
        if (stance) {
          s.pos.copy(s.planted);
        } else {
          const t = (lp - duty) / (1 - duty);
          // Aim where the rest spot will be at mid-stance of the next step.
          const ahead = (1 - t) * (1 - duty) * cycle + duty * cycle * 0.5;
          const h = this.heading + this.turn * ahead;
          this.restSpot(
            s,
            this.x + sh * this.speed * ahead,
            this.z + ch * this.speed * ahead,
            h,
            ground,
            _v,
          );
          s.pos.lerpVectors(s.from, _v, smooth(t));
          s.pos.y = ground(s.pos.x, s.pos.z) + lift * Math.sin(Math.PI * t);
        }
      }
    }

    // ----- the body -----
    this.jawNow += (cmd.jaw - this.jawNow) * ease(8, dt);
    this.crouchNow += (cmd.crouch - this.crouchNow) * ease(5, dt);
    this.browNow += (cmd.brow - this.browNow) * ease(6, dt);
    const w = this.walking;
    const legs = this.legs.length;
    const bob = -g.bob * w * Math.cos(this.phase * Math.PI * 2 * (legs === 2 ? 2 : 1));
    const sway = g.sway * w * Math.sin(this.phase * Math.PI * 2);
    const gy = ground(this.x, this.z);
    // Tilt with the slope, from the ground ahead and behind.
    const reach = Math.max(1, g.stride * 0.6);
    const ahead = ground(this.x + sh * reach, this.z + ch * reach);
    const behind = ground(this.x - sh * reach, this.z - ch * reach);
    const pitch = air
      ? -air.pitch
      : Math.atan2(behind - ahead, 2 * reach) * 0.6 + this.crouchNow * 0.1;
    const breath = Math.sin(this.time * 1.8) * 0.012;
    const pelvisY = air
      ? air.y
      : Math.max(gy, (ahead + behind) * 0.5) + this.hipHeight + bob - this.crouchNow * g.crouch;
    const root = 0;
    const wp0 = this.wp[root] ?? new Vector3();
    const wq0 = this.wq[root] ?? new Quaternion();
    wp0.set(this.x + ch * sway * 0.25, pelvisY, this.z - sh * sway * 0.25);
    wq0.setFromAxisAngle(UP, this.heading);
    _q.setFromAxisAngle(_v.set(1, 0, 0), pitch);
    wq0.multiply(_q);
    _q.setFromAxisAngle(_v.set(0, 0, 1), -sway * 0.5 + (air ? air.roll : 0));
    wq0.multiply(_q);

    // Local rotations of everything but the legs.
    for (const b of this.bones) b.quaternion.identity();
    const spineRest = this.spine.slice(1);
    spineRest.forEach((i, k) => {
      const b = this.bones[i];
      if (!b) return;
      // Undo some of the roll up the back; breathe in the chest.
      _q.setFromAxisAngle(_v.set(0, 0, 1), (sway * 0.5) / spineRest.length);
      b.quaternion.multiply(_q);
      // A swimmer that waves its whole body: the wave runs from the chest back to the tail.
      if (air && this.swimLead && g.swim) {
        const back = spineRest.length - k;
        _q.setFromAxisAngle(
          UP,
          g.swim.tail * 0.3 * air.amp * Math.sin(air.flap - (this.swimLead - back) * 0.8),
        );
        b.quaternion.multiply(_q);
      }
      if (k === spineRest.length - 1) {
        _q.setFromAxisAngle(_v.set(1, 0, 0), breath);
        b.quaternion.multiply(_q);
      }
    });

    // Looking: where to turn the head (in the body's frame), on a spring.
    let wantYaw = 0.25 * Math.sin(this.time * 0.31) + 0.12 * Math.sin(this.time * 0.77);
    let wantPitch = 0.05 * Math.sin(this.time * 0.23);
    const headBind = this.bind[this.head] ?? ZERO;
    if (cmd.look) {
      _v.set(this.x, pelvisY, this.z);
      _v2.set(headBind.x, headBind.y - this.hipHeight, headBind.z).applyAxisAngle(UP, this.heading);
      _v.add(_v2);
      _v3.subVectors(cmd.look, _v);
      wantYaw = wrap(Math.atan2(_v3.x, _v3.z) - this.heading);
      wantPitch = Math.atan2(_v3.y, Math.hypot(_v3.x, _v3.z));
    }
    // The head leads into turns.
    wantYaw += this.turn * 0.35;
    this.bendNow += (cmd.bend - this.bendNow) * ease(2.5, dt);
    const yawMax = 1.15 + 1.35 * this.bendNow;
    const pitchMax = 0.5 + 0.7 * this.bendNow;
    const yawC = clamp(wantYaw, -yawMax, yawMax);
    const pitchC = clamp(wantPitch - pitch, -pitchMax, pitchMax);
    this.lookYaw += (yawC - this.lookYaw) * ease(3.5, dt);
    this.lookPitch += (pitchC - this.lookPitch) * ease(3.5, dt);
    // The eyes do the rest, quicker.
    this.eyeLook.yaw +=
      (clamp(wantYaw - this.lookYaw, -0.45, 0.45) - this.eyeLook.yaw) * ease(12, dt);
    this.eyeLook.pitch +=
      (clamp(wantPitch - pitch - this.lookPitch, -0.3, 0.3) - this.eyeLook.pitch) * ease(12, dt);
    const chain = [...this.neck, this.head];
    const share = 1 / chain.length;
    // The head stays steady while the body bobs.
    const steady = -bob * 0.15 - pitch * 0.5;
    chain.forEach((i, k) => {
      const b = this.bones[i];
      if (!b) return;
      _q.setFromAxisAngle(UP, this.lookYaw * share);
      b.quaternion.multiply(_q);
      _q.setFromAxisAngle(
        _v.set(1, 0, 0),
        -this.lookPitch * share + (k === chain.length - 1 ? steady : 0) - this.crouchNow * 0.05,
      );
      b.quaternion.multiply(_q);
    });
    const jawB = this.bones[this.jaw];
    if (jawB) jawB.quaternion.setFromAxisAngle(_v.set(1, 0, 0), this.jawNow * g.jawOpen);
    this.brows.forEach((i) => {
      const b = this.bones[i];
      const bb = this.bind[i];
      const pb = this.bind[this.parent[i] ?? 0];
      if (!b || !bb || !pb) return;
      b.position.set(bb.x - pb.x, bb.y - pb.y + this.browNow * this.browStep, bb.z - pb.z);
      // Angry brows tilt in; surprised ones lift.
      _q.setFromAxisAngle(_v.set(0, 0, 1), (bb.x > 0 ? 1 : -1) * this.browNow * -0.25);
      b.quaternion.copy(_q);
    });

    // The tail: a travelling wave while walking, idle swishes, and lag behind turns.
    const tn = this.tail.length;
    let parentYaw = this.heading;
    this.tail.forEach((i, k) => {
      const swimWave =
        air && g.swim
          ? g.swim.tail * air.amp * Math.sin(air.flap - (k + this.swimLead) * 0.8) * ((k + 1) / tn)
          : 0;
      const wave =
        g.sway * 1.6 * w * Math.sin(this.phase * Math.PI * 2 - k * 0.7) * ((k + 1) / tn) +
        (g.swish ?? 0.06) * Math.sin(this.time * 0.9 - k * 0.6) +
        swimWave;
      const want = parentYaw + wave;
      const cur = this.tailYaw[k] ?? want;
      const next = cur + wrap(want - cur) * ease(9 / (1 + k * 0.7), dt);
      this.tailYaw[k] = next;
      const local = clamp(wrap(next - parentYaw), -0.6, 0.6);
      const b = this.bones[i];
      if (b) {
        _q.setFromAxisAngle(UP, local);
        b.quaternion.multiply(_q);
        _q.setFromAxisAngle(_v.set(1, 0, 0), 0.015 * Math.sin(this.time * 0.5 + k));
        b.quaternion.multiply(_q);
      }
      parentYaw = wrap(parentYaw + local);
    });

    // Wings beat from the shoulder, the finger lagging; the legs trail behind.
    if (air && this.wing.length === 5) {
      const beat = air.amp * Math.sin(air.flap);
      const lag = air.amp * Math.sin(air.flap - 0.9);
      const [sh2, el, fi, hp, kn] = this.wing;
      for (let k = 0; k < 2; k++) {
        const side = k === 0 ? 1 : -1;
        this.turnBone(sh2?.[k], Z_AXIS, side * (beat * 0.6 + 0.08));
        this.turnBone(el?.[k], Z_AXIS, -side * beat * 0.2);
        this.turnBone(fi?.[k], Z_AXIS, side * lag * 0.35);
        this.turnBone(hp?.[k], X_AXIS, 1.25);
        this.turnBone(kn?.[k], X_AXIS, -0.4);
      }
    }

    // Flippers in the water, by how the animal swims.
    if (air && this.paddles.length) {
      const style = g.swim?.style ?? 'flap';
      this.paddles.forEach((pair, k) => {
        pair.forEach((i, side) => {
          const sgn = side === 0 ? 1 : -1;
          if (style === 'flap') {
            // Underwater flight: down and up like a wing, the edge turned on the way back;
            // the hind pair half a beat after the front one.
            const ph = air.flap * 0.5 - k * Math.PI * 0.5;
            const stroke = air.amp * Math.sin(ph);
            this.turnBone(i, Z_AXIS, sgn * (stroke * 0.38 - 0.05));
            this.turnBone(i, X_AXIS, air.amp * Math.cos(ph) * 0.22);
            this.turnBone(i, UP, sgn * 0.12);
          } else {
            // Steering paddles: held back along the body, moving a little.
            const tuck = style === 'wave' ? 0.45 : 0.3;
            const wob = air.amp * Math.sin(air.flap * 0.5 + k) * 0.08;
            this.turnBone(i, UP, sgn * (tuck + wob));
            this.turnBone(i, Z_AXIS, sgn * (-0.1 + wob));
          }
        });
      });
    }

    // World transforms down the tree (joints come parent first).
    this.forward();

    // ----- legs by IK -----
    if (!air) {
      for (const s of this.legs) {
        this.solveLeg(s, ground);
        if (s.fold >= 0) this.foldBack(s);
      }
    }

    // The root bone, relative to the creature's group (placed at the body, no rotation).
    const rootB = this.bones[root];
    if (rootB) {
      rootB.position.set(0, wp0.y - gy, 0);
      rootB.quaternion.copy(wq0);
    }
    this.groundY = gy;
    this.bodyX = wp0.x;
    this.bodyZ = wp0.z;

    // Taking off or landing: the whole pose eases from the last one.
    if (!!air !== this.wasAir) {
      this.wasAir = !!air;
      this.blendT = 0;
      this.fromQ.forEach((q, i) => q.copy(this.lastQ[i] ?? q));
      this.fromRoot.copy(this.lastRoot);
    }
    if (this.blendT < 1) {
      this.blendT = Math.min(1, this.blendT + dt / 0.5);
      const t = smooth(this.blendT);
      this.bones.forEach((b, i) => {
        _q2.copy(b.quaternion);
        b.quaternion.slerpQuaternions(this.fromQ[i] ?? _q2, _q2, t);
      });
      if (rootB) rootB.position.lerpVectors(this.fromRoot, _v.copy(rootB.position), t);
    }
    this.bones.forEach((b, i) => this.lastQ[i]?.copy(b.quaternion));
    if (rootB) this.lastRoot.copy(rootB.position);

    // Blinking now and then (and twice, sometimes).
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.blink = Math.min(1, this.blink + dt * 14);
      if (this.blink >= 1) this.nextBlink = Math.random() < 0.2 ? 0.12 : 2 + Math.random() * 4;
    } else {
      this.blink = Math.max(0, this.blink - dt * 9);
    }
  }

  /** A joint's place in the world this frame. */
  jointWorld(i: number, out: Vector3): Vector3 {
    return out.copy(this.wp[i] ?? ZERO);
  }

  /** A joint's turn in the world this frame (none at rest, facing +z). */
  jointTurn(i: number, out: Quaternion): Quaternion {
    const q = this.wq[i];
    return q ? out.copy(q) : out.identity();
  }

  /** Where the creature's group sits this frame: under the pelvis, on the ground. */
  groundY = 0;
  bodyX = 0;
  bodyZ = 0;

  private forward(): void {
    for (let i = 1; i < this.bones.length; i++) {
      const p = this.parent[i] ?? 0;
      const b = this.bones[i];
      const wq = this.wq[i];
      const wp = this.wp[i];
      const pq = this.wq[p];
      const pp = this.wp[p];
      if (!b || !wq || !wp || !pq || !pp) continue;
      wq.multiplyQuaternions(pq, b.quaternion);
      wp.copy(b.position).applyQuaternion(pq).add(pp);
    }
  }

  private turnBone(i: number | undefined, axis: Vector3, angle: number): void {
    const b = i === undefined ? undefined : this.bones[i];
    if (b) b.quaternion.multiply(_q.setFromAxisAngle(axis, angle));
  }

  /**
   * The wing finger folded back along the arm: its tip just over and behind the shoulder, a
   * little outside the body. The skin hangs between body, wrist and tip, so with the tip by
   * the shoulder it closes up into a narrow fold along the arm instead of a cape.
   */
  private foldBack(s: LegState): void {
    const wrist = this.wp[s.ankle];
    const shoulder = this.wp[s.hip];
    if (!wrist || !shoulder) return;
    const len = wrist.distanceTo(shoulder);
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    _v3.copy(shoulder);
    _v3.y += len * 0.12;
    _v3.x += -sin * len * 0.1 + cos * s.side * len * 0.1;
    _v3.z += -cos * len * 0.1 - sin * s.side * len * 0.1;
    this.aim(s.fold, _v3.sub(wrist));
  }

  /** Turns bone i (whose parent's world rotation is known) so it points along `dir`. */
  private aim(i: number, dir: Vector3): void {
    const c = this.child[i] ?? -1;
    const p = this.parent[i] ?? 0;
    const b = this.bones[i];
    const pq = this.wq[p];
    const bi = this.bind[i];
    const bc = this.bind[c];
    const wq = this.wq[i];
    const wp = this.wp[i];
    const pp = this.wp[p];
    if (c < 0 || !b || !pq || !bi || !bc || !wq || !wp || !pp) return;
    _v.subVectors(bc, bi).normalize().applyQuaternion(pq);
    _v2.copy(dir).normalize();
    _q.setFromUnitVectors(_v, _v2);
    wq.multiplyQuaternions(_q, pq);
    _q2.copy(pq).invert();
    b.quaternion.multiplyQuaternions(_q2, wq);
    wp.copy(b.position).applyQuaternion(pq).add(pp);
    // Its child (the tip) moves with it.
    const cb = this.bones[c];
    const wc = this.wp[c];
    const qc = this.wq[c];
    if (cb && wc && qc) {
      wc.copy(cb.position).applyQuaternion(wq).add(wp);
      qc.multiplyQuaternions(wq, cb.quaternion);
    }
  }

  private solveLeg(s: LegState, ground: Ground): void {
    const hq = Math.cos(this.heading);
    const hs = Math.sin(this.heading);
    const rot = (v: Vector3) => v.set(v.x * hq + v.z * hs, v.y, -v.x * hs + v.z * hq);
    _hip.copy(this.wp[s.hip] ?? ZERO);
    // The foot joint over its spot, the toe ahead of it, the heel (ankle) above and behind.
    _foot.set(s.pos.x, s.pos.y + s.footY, s.pos.z);
    rot(_toe.copy(s.toeOff)).add(_foot);
    if (s.stance) _toe.y = Math.max(_toe.y, ground(_toe.x, _toe.z) + s.footY + s.toeOff.y);
    rot(_ankle.copy(s.ankleOff)).add(_foot);
    // Reach: if the leg can't, the heel comes up toward the hip.
    const reach = (s.l1 + s.l2) * 0.999;
    _v3.subVectors(_ankle, _hip);
    const dist = _v3.length();
    if (dist > reach) _ankle.copy(_hip).addScaledVector(_v3, reach / dist);
    // The knee: in the plane of hip, heel and the pole (forward for hind legs).
    const dd = Math.min(_hip.distanceTo(_ankle), reach);
    const a = (s.l1 * s.l1 - s.l2 * s.l2 + dd * dd) / (2 * dd);
    const h = Math.sqrt(Math.max(0, s.l1 * s.l1 - a * a));
    _fwd.subVectors(_ankle, _hip).normalize();
    _pole.set(hs * s.leg.bend, 0.15, hq * s.leg.bend);
    _pole.addScaledVector(_fwd, -_pole.dot(_fwd)).normalize();
    _knee.copy(_hip).addScaledVector(_fwd, a).addScaledVector(_pole, h);
    this.aim(s.hip, _v3.subVectors(_knee, _hip));
    this.aim(s.knee, _v3.subVectors(_ankle, _knee));
    this.aim(s.ankle, _v3.subVectors(_foot, _ankle));
    this.aim(s.foot, _v3.subVectors(_toe, _foot));
  }
}
