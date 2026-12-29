import { Vector3 } from 'three';

import type { Polyline } from '../jungleLayout';

import type { Creature } from './creature';
import { idleCommand, type Command } from './motion';

/**
 * A family on a trail: animals walking one behind another along the same path, like a real
 * herd. The first in line leads; each of the others keeps its distance behind the one ahead
 * (their half lengths and a little room), a step to the side. At the trail's end the leader
 * stops and the others close up behind; then they eat (the long-necks, each from its own
 * tree, the young grazing) or look round (the T-rexes), turn back, and the last in line leads
 * the way back. Come close, or let a T-rex roar nearby, and a herd that can take fright
 * hurries off together, away from the trouble. A family with a roarer turns to roar at
 * whoever comes close, the young one joining in a moment later.
 */

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A trail measured along its length (metres from its start). */
export class Trail {
  readonly xs: Float64Array;
  readonly zs: Float64Array;
  /** Metres from the start to each point. */
  readonly s: Float64Array;
  readonly length: number;

  constructor(line: Polyline) {
    this.xs = line.xs;
    this.zs = line.zs;
    this.s = new Float64Array(line.xs.length);
    for (let i = 1; i < line.xs.length; i++) {
      const dx = (line.xs[i] ?? 0) - (line.xs[i - 1] ?? 0);
      const dz = (line.zs[i] ?? 0) - (line.zs[i - 1] ?? 0);
      this.s[i] = (this.s[i - 1] ?? 0) + Math.hypot(dx, dz);
    }
    this.length = this.s[this.s.length - 1] ?? 0;
  }

  private index(s: number): number {
    const n = this.s.length;
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((this.s[mid] ?? 0) <= s) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  /** The point `s` metres along, moved `side` metres to the right of the way forward. */
  at(s: number, side: number, out: Vector3): Vector3 {
    const c = clamp(s, 0, this.length);
    const i = Math.min(this.index(c), this.s.length - 2);
    const s0 = this.s[i] ?? 0;
    const s1 = this.s[i + 1] ?? s0 + 1;
    const t = (c - s0) / Math.max(1e-6, s1 - s0);
    const x0 = this.xs[i] ?? 0;
    const z0 = this.zs[i] ?? 0;
    const x1 = this.xs[i + 1] ?? x0;
    const z1 = this.zs[i + 1] ?? z0;
    const len = Math.hypot(x1 - x0, z1 - z0) || 1;
    // Right of the way forward (+s): (dz, -dx).
    out.x = x0 + (x1 - x0) * t + ((z1 - z0) / len) * side;
    out.z = z0 + (z1 - z0) * t - ((x1 - x0) / len) * side;
    out.y = 0;
    return out;
  }

  /** The way forward (+s) at `s`, as a heading. */
  heading(s: number): number {
    const i = Math.min(this.index(clamp(s, 0, this.length)), this.s.length - 2);
    return Math.atan2(
      (this.xs[i + 1] ?? 0) - (this.xs[i] ?? 0),
      (this.zs[i + 1] ?? 0) - (this.zs[i] ?? 0),
    );
  }

  /** How far along the trail the point nearest to (x, z) is. */
  nearest(x: number, z: number): number {
    let best = Infinity;
    let at = 0;
    for (let i = 0; i < this.s.length - 1; i++) {
      const x0 = this.xs[i] ?? 0;
      const z0 = this.zs[i] ?? 0;
      const dx = (this.xs[i + 1] ?? 0) - x0;
      const dz = (this.zs[i + 1] ?? 0) - z0;
      const l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - x0) * dx + (z - z0) * dz) / l2, 0, 1);
      const d = (x0 + dx * t - x) ** 2 + (z0 + dz * t - z) ** 2;
      if (d < best) {
        best = d;
        at = (this.s[i] ?? 0) + t * ((this.s[i + 1] ?? 0) - (this.s[i] ?? 0));
      }
    }
    return at;
  }
}

export interface Member {
  name: string;
  c: Creature;
  cmd: Command;
  look: Vector3;
  /** A youngster: grazes instead of browsing, roars a moment after its parent. */
  young: boolean;
  /** Half its length (front to back), metres: the room it needs in the line. */
  half: number;
  /** Where it walks across the trail (metres right of the middle). */
  side: number;
  /** Where it is along the trail. */
  s: number;
  /** The leaves it eats at each end of the trail (0: start, 1: end), if it has a tree there. */
  feed: [Vector3 | null, Vector3 | null];
  /** How far ahead of its feet its stretched-out head reaches. */
  reach: number;
  state: string;
  acc: number;
  /** Heavy feet: dust and mud, a wider body to walk round. */
  heavy: boolean;
  /** The soft shadow's size: length, width, and how far forward its middle is. */
  size: { len: number; wide: number; mid: number };
}

export interface FamilyOptions {
  /** Its walking pace (the leader's), m/s. */
  speed: number;
  /** Eats at the trail's ends (else looks round a few seconds). */
  eats: boolean;
  /** Roars at whoever comes close. */
  roars: boolean;
  /** Takes fright and hurries off. */
  shy: boolean;
  /** How far from the trail's ends the leader stops, metres. */
  margin: number;
}

type Mode = 'walk' | 'arrive' | 'eat' | 'pause' | 'roar';

const _p = new Vector3();

export class Family {
  /** In line, first to last, for the way it is going now. */
  private order: Member[];
  /** +1: towards the trail's end; -1: towards its start. */
  dir: 1 | -1 = 1;
  mode: Mode = 'walk';
  private t = 0;
  /** Hurrying off: seconds left. */
  private flee = 0;
  private calm = 0;
  private lastRoar = -30;
  private readonly fear = new Vector3();
  /** Set the frame its roarer roars (the herd tells the others). */
  roared: Vector3 | null = null;

  constructor(
    readonly trail: Trail,
    readonly members: Member[],
    readonly o: FamilyOptions,
  ) {
    this.order = [...members];
  }

  /** How far behind the leader the k-th in line keeps (metres along the trail). */
  gapOf(k: number, order: Member[] = this.order): number {
    let g = 0;
    for (let i = 1; i <= k; i++) g += (order[i - 1]?.half ?? 0) + (order[i]?.half ?? 0) + 3;
    return g;
  }

  /** Where the k-th in line stops at the end it is walking to. */
  stopAt(k: number, dir: 1 | -1, order: Member[]): number {
    const end = dir > 0 ? this.trail.length - this.o.margin : this.o.margin;
    return end - dir * this.gapOf(k, order);
  }

  /** The line for walking the other way (the last becomes the first). */
  lineFor(dir: 1 | -1): Member[] {
    return dir === this.dir ? this.order : [...this.order].reverse();
  }

  private turnBack(): void {
    this.dir = this.dir > 0 ? -1 : 1;
    this.order.reverse();
  }

  get leader(): Member | undefined {
    return this.order[0];
  }

  /** A fright from (x, z): hurry off the other way. */
  scare(x: number, z: number, time: number): void {
    if (!this.o.shy || this.flee > 0 || time < this.calm) return;
    const from = this.trail.nearest(x, z);
    const mid = this.order.reduce((a, m) => a + m.s, 0) / Math.max(1, this.order.length);
    const away: 1 | -1 = mid >= from ? 1 : -1;
    if (away !== this.dir) this.turnBack();
    this.fear.set(x, 0, z);
    this.mode = 'walk';
    this.t = 0;
    this.flee = 12;
    this.calm = time + 30;
  }

  /** One frame of the family's minds: every member's command. */
  think(dt: number, cam: Vector3, time: number, ground: (x: number, z: number) => number): void {
    this.t += dt;
    this.flee = Math.max(0, this.flee - dt);
    this.roared = null;
    for (const m of this.members) {
      Object.assign(m.cmd, idleCommand());
      m.s = this.trail.nearest(m.c.rig.x, m.c.rig.z);
    }
    const lead = this.leader;
    if (!lead) return;
    const near = (m: Member) => Math.hypot(cam.x - m.c.rig.x, cam.z - m.c.rig.z);
    // Someone came close: the shy hurry off, the roarer roars.
    if (this.o.shy && this.members.some((m) => near(m) < 20)) this.scare(cam.x, cam.z, time);
    const roarer = this.members.find((m) => !m.young);
    if (
      this.o.roars &&
      roarer &&
      this.mode !== 'roar' &&
      near(roarer) < 22 &&
      time - this.lastRoar > 20
    ) {
      this.mode = 'roar';
      this.t = 0;
      this.roared = new Vector3(roarer.c.rig.x, 0, roarer.c.rig.z);
    }
    if (this.mode === 'roar') {
      for (const m of this.members) this.roar(m, m.young ? this.t - 0.6 : this.t, cam);
      if (this.t > 5) {
        this.lastRoar = time;
        this.mode = 'walk';
        this.t = 0;
      }
      return;
    }
    const pace = this.o.speed * (this.flee > 0 ? 1.6 : 1);
    // The leader: along the trail to its end, then waits for the others.
    const end = this.stopAt(0, this.dir, this.order);
    if (this.mode === 'walk' && (end - lead.s) * this.dir < 1.5) {
      this.mode = 'arrive';
      this.t = 0;
    }
    if (this.mode === 'arrive') {
      const settled = this.order.every(
        (m, k) => Math.abs(this.stopAt(k, this.dir, this.order) - m.s) < 3,
      );
      if (settled || this.t > 25) {
        this.mode = this.o.eats ? 'eat' : 'pause';
        this.t = 0;
      }
    }
    const done = this.mode === 'eat' ? this.t > 30 : this.mode === 'pause' ? this.t > 4 : false;
    if (done) {
      this.turnBack();
      this.mode = 'walk';
      this.t = 0;
    }
    const endNo = this.dir > 0 ? 1 : 0;
    this.order.forEach((m, k) => {
      const goal =
        this.mode === 'walk' ? lead.s + this.dir * 40 : this.stopAt(k, this.dir, this.order);
      const target =
        k === 0
          ? goal
          : this.dir > 0
            ? Math.min(goal, lead.s - this.gapOf(k))
            : Math.max(goal, lead.s + this.gapOf(k));
      const behind = (target - m.s) * this.dir;
      const stay = this.mode === 'eat' || this.mode === 'pause' || behind < 1;
      const leaves = m.feed[endNo];
      if (stay && this.mode === 'eat' && leaves) {
        this.browse(m, leaves, cam, time);
        return;
      }
      if (stay && this.mode === 'eat' && m.young) {
        this.graze(m, ground, time);
        return;
      }
      if (stay) {
        m.state = this.mode === 'walk' ? 'wait' : this.mode;
        // Facing along the trail, a look round (or at you, if near).
        const h = this.trail.heading(m.s) + (this.dir > 0 ? 0 : Math.PI);
        m.cmd.turn = clamp(wrap(h - m.c.rig.heading) * 0.8, -0.4, 0.4);
        if (near(m) < 35) m.cmd.look = m.look.copy(cam);
        return;
      }
      // Walking: a point a few metres ahead along the trail, its own step to the side.
      m.state = this.flee > 0 ? 'flee' : 'walk';
      const ahead = clamp(behind, 4, 10);
      this.trail.at(m.s + this.dir * ahead, m.side * this.dir, _p);
      const err = wrap(Math.atan2(_p.x - m.c.rig.x, _p.z - m.c.rig.z) - m.c.rig.heading);
      m.cmd.turn = clamp(err * 1.2, -0.6, 0.6);
      // The leader at its pace; the others hurry up when left behind, ease off coming close.
      const want = k === 0 ? pace : pace * clamp(behind / 8, 0, 1.3);
      m.cmd.speed = want * Math.max(0.3, 1 - Math.abs(err) / 1.2);
      if (this.flee > 0)
        m.cmd.look = m.look.copy(this.fear).setY(ground(this.fear.x, this.fear.z) + 3);
      else if (near(m) < 35) m.cmd.look = m.look.copy(cam);
    });
  }

  /** Up to its tree until the leaves are within the neck's reach, then eating. */
  private browse(m: Member, leaves: Vector3, cam: Vector3, time: number): void {
    const r = m.c.rig;
    const err = wrap(Math.atan2(leaves.x - r.x, leaves.z - r.z) - r.heading);
    const dist = Math.hypot(leaves.x - r.x, leaves.z - r.z);
    if (dist > m.reach + 0.5 || Math.abs(err) > 0.15) {
      m.state = 'face';
      m.cmd.turn = clamp(err * 1.2, -0.6, 0.6);
      m.cmd.speed =
        dist > m.reach + 0.5 ? this.o.speed * 0.5 * Math.max(0.3, 1 - Math.abs(err)) : 0;
      m.cmd.look = m.look.copy(leaves);
      return;
    }
    m.state = 'eat';
    // Reaching into the leaves and chewing, a glance at you now and then.
    const t = (time + m.reach) % 8;
    const glance = Math.hypot(cam.x - r.x, cam.z - r.z) < 60 && t > 5.5 && t < 7.2;
    m.cmd.look = glance ? m.look.copy(cam) : m.look.copy(leaves);
    m.cmd.brow = glance ? 0.5 : 0;
    m.cmd.jaw = 0.18 + 0.18 * Math.sin(time * 6.5);
  }

  /** A youngster's meal: head down to the ferns and grass ahead, chewing. */
  private graze(m: Member, ground: (x: number, z: number) => number, time: number): void {
    const r = m.c.rig;
    m.state = 'graze';
    const a = r.heading + Math.sin(time * 0.3 + m.reach) * 0.5;
    const x = r.x + Math.sin(a) * m.reach * 0.9;
    const z = r.z + Math.cos(a) * m.reach * 0.9;
    m.cmd.look = m.look.set(x, ground(x, z) + 0.3, z);
    m.cmd.crouch = 0.4;
    m.cmd.jaw = 0.2 + 0.2 * Math.sin(time * 7);
  }

  /** Crouch, the roar, a moment's glare after. */
  private roar(m: Member, t: number, cam: Vector3): void {
    m.state = 'roar';
    m.cmd.look = m.look.copy(cam);
    if (t < 0) return;
    if (t < 0.8) {
      m.cmd.crouch = 1;
      m.cmd.brow = -1;
    } else if (t < 2.6) {
      m.look.y += 8;
      m.cmd.crouch = 0.5;
      m.cmd.jaw = 1;
      m.cmd.brow = -1;
    } else {
      m.cmd.brow = 0.3;
    }
  }
}
