import { Euler, Quaternion, Vector3, type Group, type Mesh } from 'three';

import {
  poseHero,
  seated,
  stride,
  type HeroPose,
  type HeroRig,
} from '@/components/worldLook/heroModel';

/**
 * The explorer's moves in the game, from the game loop: walking and running by a stride phase,
 * sitting in the saddle (also in flight), the sleep-dart rifle coming from the back into the
 * hands to aim, and crouching to pick up a caught dinosaur.
 */

/** What Hero.tsx keeps on its group (userData.hero) for the loop to move. */
export interface HeroHandle {
  rig: HeroRig;
  rifle: Mesh;
  /** The axe and the pickaxe in the right hand (shown only while working). */
  axe: Mesh;
  pickaxe: Mesh;
  /** Stride phase, radians. */
  phase: number;
  /** 0 walking .. 1 running, eased. */
  run: number;
  /** Eased 0..1: how far the rifle has come into the hands. */
  aim: number;
}

// The rifle across the back (in the hips' space, as in the showcase's torso) and in the hands.
const BACK = new Vector3(0.01, 0.4, -0.48);
const BACK_TURN = new Quaternion().setFromUnitVectors(
  new Vector3(0, 0, 1),
  new Vector3(0.66, 0.7, 0).normalize(),
);
const HANDS = new Vector3(0.12, 0.42, 0.42);
const HANDS_TURN = new Quaternion().setFromEuler(new Euler(-0.05, 0, 0));

/** Reused every frame (no garbage): a key left undefined takes poseHero's default. */
const pose = {} as Record<keyof HeroPose, number | undefined>;
const keys: (keyof HeroPose)[] = [
  'y',
  'lean',
  'twist',
  'nod',
  'look',
  'legL',
  'legR',
  'kneeL',
  'kneeR',
  'spread',
  'armL',
  'armR',
  'outL',
  'outR',
];

export function heroHandle(g: Group | null): HeroHandle | null {
  return (g?.userData.hero as HeroHandle | undefined) ?? null;
}

export interface HeroMoves {
  dt: number;
  time: number;
  moving: boolean;
  running: boolean;
  /** In the saddle (a walking or a flying mount). */
  riding: boolean;
  /** The saddle: half the back's width (metres), and 1 lying low along a flyer's neck. */
  ride?: { width: number; low: number } | null;
  /** 0..1: the rifle wanted in the hands. */
  aim: number;
  /** 0..1: how deep the crouch is. */
  crouch: number;
  /** Cutting a tree or digging ore: the tool and the seconds since the work began. */
  work?: { kind: 'chop' | 'dig'; t: number } | null;
}

/** One swing: up over the shoulder, then down hard, twice in the work's time. */
const SWING_SECONDS = 0.8;

function swing(t: number): number {
  const u = (t % SWING_SECONDS) / SWING_SECONDS;
  if (u < 0.55) return -0.4 - 2.4 * Math.sin((u / 0.55) * Math.PI * 0.5);
  if (u < 0.72) return -2.8 + 2.3 * ((u - 0.55) / 0.17);
  return -0.5 + 0.1 * ((u - 0.72) / 0.28);
}

export function driveHero(h: HeroHandle, m: HeroMoves) {
  const ease = Math.min(1, m.dt * 6);
  h.run += ((m.running ? 1 : 0) - h.run) * ease;
  h.aim += (m.aim - h.aim) * ease;
  // About 1.5 strides a second walking, 2.4 running.
  if (m.moving && !m.riding) h.phase += m.dt * (9 + 6 * h.run);
  for (const k of keys) pose[k] = undefined;
  if (m.riding) Object.assign(pose, seated(m.time * 4, m.ride?.width, m.ride?.low));
  else if (m.moving) Object.assign(pose, stride(h.phase, h.run));
  else {
    // Standing: a slow breath, the arms at the sides.
    pose.y = Math.sin(m.time * 1.6) * 0.006;
    pose.armL = Math.sin(m.time * 1.6) * 0.03;
    pose.armR = -Math.sin(m.time * 1.6) * 0.03;
  }
  const a = h.aim;
  if (a > 0.001) {
    // Both hands forward on the rifle, the head a little down along it.
    pose.armR = (pose.armR ?? 0) * (1 - a) - 1.35 * a;
    pose.armL = (pose.armL ?? 0) * (1 - a) - 1.45 * a;
    pose.outR = (pose.outR ?? 0.08) * (1 - a) - 0.12 * a;
    pose.outL = (pose.outL ?? 0.08) * (1 - a) - 0.38 * a;
    pose.nod = (pose.nod ?? 0) + 0.08 * a;
  }
  const c = m.crouch;
  if (c > 0.001 && !m.riding) {
    pose.y = (pose.y ?? 0) - 0.3 * c;
    pose.legL = (pose.legL ?? 0) * (1 - c) - 0.9 * c;
    pose.legR = (pose.legR ?? 0) * (1 - c) - 0.9 * c;
    pose.kneeL = (pose.kneeL ?? 0) * (1 - c) + 1.6 * c;
    pose.kneeR = (pose.kneeR ?? 0) * (1 - c) + 1.6 * c;
    pose.lean = (pose.lean ?? 0) + 0.5 * c;
    pose.armL = (pose.armL ?? 0) - 0.8 * c;
    pose.armR = (pose.armR ?? 0) - 0.8 * c;
  }
  const w = m.work;
  h.axe.visible = w?.kind === 'chop';
  h.pickaxe.visible = w?.kind === 'dig';
  if (w && !m.riding) {
    // Both hands on the handle, up and down together; a lean into each blow.
    const arm = swing(w.t);
    pose.armR = arm;
    pose.armL = arm + 0.15;
    pose.outR = -0.18;
    pose.outL = -0.42;
    pose.lean = (pose.lean ?? 0) + 0.12 + 0.12 * Math.max(0, (arm + 1.5) / 1.5);
    pose.legL = -0.25;
    pose.kneeL = 0.35;
    pose.legR = 0.15;
  }
  poseHero(h.rig, pose as HeroPose);
  h.rifle.position.lerpVectors(BACK, HANDS, a);
  h.rifle.quaternion.slerpQuaternions(BACK_TURN, HANDS_TURN, a);
}
