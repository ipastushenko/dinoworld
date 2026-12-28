import { START } from './jungleLayout';
import type { TimeName } from './timeOfDay';

/**
 * The scene's own little state: where the eye is, how it moves, the time of day. A plain object
 * changed every frame (no React updates in the loop); the buttons listen for the rare changes
 * (mode, time) through `onChange`.
 */
export type Mode = 'walk' | 'fly' | 'free';

export interface View {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  mode: Mode;
  /** Wanted height above the ground in flight, metres (the wheel: 12–40). */
  flyHeight: number;
  /** 0 on the ground, 1 in the air; between while taking off or landing. */
  air: number;
}

export interface JungleState {
  view: View;
  time: TimeName;
  /** The time it changes from, and how far the change is (0..1). */
  timeFrom: TimeName;
  timeBlend: number;
  ready: boolean;
}

export const state: JungleState = {
  view: {
    x: START.x,
    y: 3,
    z: START.z,
    yaw: START.yaw,
    pitch: -0.05,
    roll: 0,
    mode: 'walk',
    flyHeight: 18,
    air: 0,
  },
  time: 'day',
  timeFrom: 'day',
  timeBlend: 1,
  ready: false,
};

const listeners = new Set<() => void>();
let version = 0;

export function onChange(f: () => void): () => void {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

export const changeVersion = (): number => version;

export function changed(): void {
  version++;
  for (const f of listeners) f();
}

export function setMode(mode: Mode): void {
  if (state.view.mode === mode) return;
  if (mode === 'fly' && state.view.pitch > -0.25) state.view.pitch = -0.35;
  if (mode === 'walk') state.view.pitch = Math.max(-0.4, Math.min(0.3, state.view.pitch));
  state.view.mode = mode;
  changed();
}

export function setTime(time: TimeName, instant = false): void {
  if (state.time === time && state.timeBlend >= 1) return;
  state.timeFrom = instant ? time : state.time;
  state.time = time;
  state.timeBlend = instant ? 1 : 0;
  changed();
}
