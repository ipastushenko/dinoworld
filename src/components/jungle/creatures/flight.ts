import { Vector3 } from 'three';

import type { AirPose, Ground } from './motion';

/**
 * A flier's path: it crouches and jumps, climbs on fast beats into a wide circle, flies round
 * flapping and gliding in turn (banked into the turn), and when called down glides back to
 * where it took off, flares (nose up, quick beats) and lands, then shuffles a few small steps
 * this way and that while it settles and folds its wings. It only says where the body is and
 * how the wings beat (and the little steps after landing); the motion engine poses the bones.
 */

export type FlightState = 'ground' | 'crouch' | 'climb' | 'cruise' | 'descend';

const CROUCH = 0.75;
/** Seconds of shuffling about after touching down. */
const SETTLE = 1.8;
const CLIMB = 2.6;
const DESCEND = 3.0;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface FlightPlan {
  /** The circle's centre, radius and height over the ground. */
  cx: number;
  cz: number;
  radius: number;
  height: number;
  /** Speed along the circle (m/s); +1 anticlockwise seen from above. */
  speed: number;
  dir: 1 | -1;
  /** Where on the circle it starts (radians), and its own wobble (for a flock). */
  angle: number;
  seed: number;
}

export class Flight {
  state: FlightState = 'ground';
  readonly pose: AirPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, flap: 0, amp: 0 };
  /** The crouch to ask of the motion engine before the jump. */
  crouch = 0;
  /** Seconds left of settling after landing (small steps and turns on the spot). */
  settling = 0;
  private t = 0;
  private angle = 0;
  private readonly home = new Vector3();
  private homeYaw = 0;
  private readonly from = new Vector3();
  private readonly at = new Vector3();
  private readonly prev = new Vector3();
  private yaw = 0;
  private roll = 0;
  private pitch = 0;
  private amp = 0;
  /** How long this climb or descent takes (longer for far places). */
  private span = 1;

  constructor(readonly plan: FlightPlan) {}

  get flying(): boolean {
    return this.state === 'climb' || this.state === 'cruise' || this.state === 'descend';
  }

  /** Start from where the animal stands (its body over the ground at x, z, heading). */
  takeOff(x: number, y: number, z: number, heading: number): void {
    if (this.state !== 'ground') return;
    this.home.set(x, y, z);
    this.homeYaw = heading;
    this.state = 'crouch';
    this.t = 0;
  }

  /** Come down where it took off, or at `at` (the body's height there: a perch). */
  land(at?: Vector3): void {
    if (this.state === 'crouch') {
      this.state = 'ground';
      this.crouch = 0;
    } else if (this.state === 'climb' || this.state === 'cruise') {
      if (at) this.home.copy(at);
      this.state = 'descend';
      this.t = 0;
      this.from.copy(this.at);
      this.span = Math.max(DESCEND, this.from.distanceTo(this.home) / this.plan.speed);
    }
  }

  /**
   * After landing: little steps forward and back and a turn this way and that, slowing down
   * as it settles (speed m/s, turn rad/s for the motion engine).
   */
  settleSteps(): { speed: number; turn: number } {
    if (this.settling <= 0) return { speed: 0, turn: 0 };
    const k = this.settling / SETTLE;
    const t = SETTLE - this.settling;
    return {
      speed: 0.22 * k * Math.sin(t * 5.5 + this.plan.seed),
      turn: 0.9 * k * Math.sin(t * 3.7 + this.plan.seed * 2),
    };
  }

  /** Already up in the circle (a flock seen circling when the scene opens). */
  cruiseNow(ground: Ground, angle: number): void {
    this.state = 'cruise';
    this.t = 0;
    this.amp = 0.5;
    this.angle = angle;
    this.circle(ground, this.at);
    this.prev.copy(this.at);
    this.yaw = this.plan.dir > 0 ? -angle : Math.PI - angle;
  }

  /** Where it is (in the air), or was last. */
  get where(): Vector3 {
    return this.at;
  }

  /** The circle point for the current angle (body height over the ground included). */
  private circle(ground: Ground, out: Vector3): Vector3 {
    const p = this.plan;
    const wob = Math.sin(this.angle * 2 + p.seed) * p.radius * 0.08;
    const r = p.radius + wob;
    out.x = p.cx + Math.cos(this.angle) * r;
    out.z = p.cz + Math.sin(this.angle) * r;
    out.y = ground(out.x, out.z) + p.height + Math.sin(this.angle * 3 + p.seed) * p.height * 0.12;
    return out;
  }

  /**
   * One frame; returns true the moment it touches down (the engine re-plants the feet).
   */
  update(dt: number, ground: Ground, bodyY: number): boolean {
    const p = this.plan;
    this.t += dt;
    if (this.state === 'ground') {
      this.settling = Math.max(0, this.settling - dt);
      return false;
    }
    if (this.state === 'crouch') {
      // Down slowly, a moment held low, then the spring.
      this.crouch = smooth(this.t / (CROUCH * 0.7));
      if (this.t < CROUCH) return false;
      this.state = 'climb';
      this.t = 0;
      this.crouch = 0;
      // The first beats come with the jump.
      this.amp = 0.8;
      this.home.y = bodyY;
      this.at.copy(this.home);
      this.prev.copy(this.home);
      this.yaw = this.homeYaw;
      // Join the circle where it is nearest, ahead along the way it flies.
      this.angle = Math.atan2(this.home.z - p.cz, this.home.x - p.cx) + p.dir * 0.9;
      this.circle(ground, this.from);
      this.span = Math.max(CLIMB, this.home.distanceTo(this.from) / p.speed);
    }
    this.angle += (p.dir * p.speed * dt) / p.radius;
    this.prev.copy(this.at);
    if (this.state === 'climb') {
      // A jump up first, then into the circle.
      const k = smooth(this.t / this.span);
      this.circle(ground, this.at);
      // The jump: up off the feet at once, fading as the path takes over.
      const jump = smooth(this.t / 0.8) * (1 - k) * p.height * 0.35;
      this.at.x = this.home.x + (this.at.x - this.home.x) * k;
      this.at.z = this.home.z + (this.at.z - this.home.z) * k;
      this.at.y = this.home.y + (this.at.y - this.home.y) * k + jump;
      if (this.t >= this.span) this.state = 'cruise';
    } else if (this.state === 'cruise') {
      this.circle(ground, this.at);
    } else {
      // Gliding home; the last metres level out over the ground (a flare).
      const k = smooth(this.t / this.span);
      this.at.lerpVectors(this.from, this.home, k);
      this.at.y += Math.sin(Math.PI * k) * p.height * 0.25;
      if (this.t >= this.span) {
        this.state = 'ground';
        this.amp = 0;
        this.settling = SETTLE;
        return true;
      }
    }
    // Heading, bank and nose from the way it moves.
    const dx = this.at.x - this.prev.x;
    const dz = this.at.z - this.prev.z;
    const dy = this.at.y - this.prev.y;
    const h = Math.hypot(dx, dz);
    const ease = 1 - Math.exp(-6 * dt);
    if (h > 1e-5) {
      const want = Math.atan2(dx, dz);
      const turn = wrap(want - this.yaw) * ease;
      this.yaw = wrap(this.yaw + turn);
      // Bank into the turn, as much as the turn needs (rate × speed against gravity).
      const rate = turn / Math.max(dt, 1e-3);
      const bank = Math.atan((rate * (h / Math.max(dt, 1e-3))) / 9.8) * 1.6;
      this.roll += (Math.max(-0.45, Math.min(0.45, -bank)) - this.roll) * ease;
      this.pitch += (Math.max(-0.5, Math.min(0.5, Math.atan2(dy, h) * 0.8)) - this.pitch) * ease;
    }
    const flare = this.state === 'descend' && this.t > this.span - 0.8;
    if (flare) this.pitch += (0.6 - this.pitch) * ease;
    // Beats: hard when climbing or landing; in the circle, flap and glide by turns.
    const cruiseBeat = Math.sin(this.t * 0.9 + p.seed) > -0.1 ? 0.75 : 0.06;
    const wantAmp =
      this.state === 'cruise' ? cruiseBeat : flare ? 1 : this.state === 'climb' ? 1 : 0.15;
    this.amp += (wantAmp - this.amp) * (1 - Math.exp(-3 * dt));
    const freq = this.state === 'cruise' ? 3.2 : 4.5;
    this.pose.flap += dt * Math.PI * 2 * freq * (0.3 + 0.7 * Math.min(1, this.amp * 1.5));
    // The wings push the body: it rises a little on each downstroke.
    const lift = -Math.cos(this.pose.flap) * this.amp * 0.012;
    this.pose.x = this.at.x;
    this.pose.y = this.at.y + lift;
    this.pose.z = this.at.z;
    this.pose.yaw = this.yaw;
    this.pose.pitch = this.pitch;
    this.pose.roll = this.roll;
    this.pose.amp = this.amp;
    return false;
  }
}
