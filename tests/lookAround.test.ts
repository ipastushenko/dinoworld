import { describe, expect, it } from 'vitest';

import {
  lookElevation,
  PITCH_DOWN,
  PITCH_UP,
  settleLook,
  tiltSpot,
  turnLook,
  type Look,
} from '@/game/world3d/lookAround';

const fresh = (): Look => ({ yaw: 0, pitch: 0, mouse: false, pad: false });

/** Runs `seconds` of frames at 60 fps. */
function frames(l: Look, seconds: number, moving: boolean, fast = false) {
  for (let t = 0; t < seconds; t += 1 / 60) settleLook(l, 1 / 60, moving, fast);
}

describe('looking around', () => {
  it('the mouse turns the view and tilts it up, but not past the limits', () => {
    const l = fresh();
    turnLook(l, 0.5, 0.4);
    expect(l.yaw).toBeCloseTo(-0.5);
    expect(l.pitch).toBeCloseTo(0.4);
    turnLook(l, 0, 10);
    expect(l.pitch).toBe(PITCH_UP);
    turnLook(l, 0, -20);
    expect(l.pitch).toBe(PITCH_DOWN);
  });

  it('standing still, the view stays where the child left it', () => {
    const l = fresh();
    turnLook(l, 1, 1);
    frames(l, 5, false);
    expect(l.yaw).toBeCloseTo(-1);
    expect(l.pitch).toBeCloseTo(1);
  });

  it('walking brings the view back behind the hero in about half a second', () => {
    const l = fresh();
    turnLook(l, 2, 1.2);
    frames(l, 0.5, true);
    expect(Math.abs(l.yaw)).toBeLessThan(0.15);
    expect(l.pitch).toBeLessThan(0.07);
    frames(l, 1, true);
    expect(l.yaw).toBe(0);
    expect(l.pitch).toBe(0);
  });

  it('running, riding or flying brings it back faster', () => {
    const walk = fresh();
    const run = fresh();
    turnLook(walk, 1, 1);
    turnLook(run, 1, 1);
    frames(walk, 0.2, true);
    frames(run, 0.2, true, true);
    expect(run.pitch).toBeLessThan(walk.pitch);
  });

  it('holding the mouse or the stick keeps the view while walking', () => {
    for (const hold of ['mouse', 'pad'] as const) {
      const l = fresh();
      turnLook(l, 1, 1);
      l[hold] = true;
      frames(l, 2, true);
      expect(l.pitch).toBeCloseTo(1);
      l[hold] = false;
      frames(l, 2, true);
      expect(l.pitch).toBe(0);
    }
  });

  it('turning all the way round goes the short way back', () => {
    const l = fresh();
    turnLook(l, Math.PI * 1.9, 0);
    expect(Math.abs(l.yaw)).toBeLessThan(Math.PI);
  });

  it('looking up brings the camera low and a little closer; looking down changes nothing', () => {
    const spot = { distance: 8, height: 5 };
    expect(tiltSpot(spot, -0.3)).toEqual(spot);
    const up = tiltSpot(spot, PITCH_UP);
    expect(up.height).toBeLessThan(1);
    expect(up.height).toBeGreaterThan(0);
    expect(up.distance).toBeLessThan(spot.distance);
    expect(up.distance).toBeGreaterThan(spot.distance * 0.6);
  });

  it('the view never looks straight up or down', () => {
    expect(lookElevation(-0.3, PITCH_UP)).toBeLessThanOrEqual(1.35);
    expect(lookElevation(-1, PITCH_DOWN)).toBeGreaterThanOrEqual(-1.2);
    expect(lookElevation(-0.3, 0)).toBeCloseTo(-0.3);
  });
});
