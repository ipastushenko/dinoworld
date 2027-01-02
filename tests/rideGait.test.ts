import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { bodyOf } from '@/components/jungle/creatures/allBodies';
import { makeBones } from '@/components/jungle/creatures/creatureAsset';
import {
  CADENCE_MAX,
  gaitFor,
  idleCommand,
  Rig,
  type StepEvent,
} from '@/components/jungle/creatures/motion';
import { jointIndex } from '@/components/jungle/creatures/species';
import { MOUNT_GROW } from '@/components/three/mountSeat';
import { HERO_SPEED, MOUNT_SPEED, RUN_FACTOR } from '@/game/world3d/sim';

const flat = () => 0;
const _at = new Vector3();
const WALKERS = ['raptor', 'longneck'] as const;

describe('a mount steps to the ride speed', () => {
  it('a slow pace keeps the natural step', () => {
    const g = bodyOf('longneck').gait;
    const now = gaitFor(g, g.speed, { stride: 0, duty: 0 });
    expect(now.stride).toBeCloseTo(g.stride);
    expect(now.duty).toBeCloseTo(g.duty);
  });

  for (const kind of WALKERS) {
    for (const run of [false, true]) {
      it(`${kind} ${run ? 'running' : 'walking'}: few steps a second, feet under the body`, () => {
        const d = bodyOf(kind);
        const g = d.gait;
        // What DinoBody gives the legs: the game's speed in the body's own size.
        const speed = (HERO_SPEED * MOUNT_SPEED[kind] * (run ? RUN_FACTOR : 1)) / MOUNT_GROW[kind];
        const steps: StepEvent[] = [];
        const ahead = reachOf(kind, speed, steps);
        // A walk at its own natural pace: where the feet are then, on the whole.
        const natural = reachOf(kind, g.speed, []);
        const cadence = steps.length / g.legs.length / 5;
        expect(cadence).toBeLessThanOrEqual(((CADENCE_MAX * g.speed) / g.stride) * 1.15);
        expect(Math.abs(ahead - natural)).toBeLessThan(g.stride * 0.25);
      });
    }
  }
});

/** Steps in place for 8 s (as a mount does); how far ahead of the hips the feet are on average. */
function reachOf(kind: string, speed: number, steps: StepEvent[]): number {
  const d = bodyOf(kind);
  const g = d.gait;
  const rig = new Rig(d, makeBones(d), 0, 0, 0, flat);
  const cmd = { ...idleCommand(), speed };
  const dt = 1 / 60;
  const _hip = new Vector3();
  let sum = 0;
  let n = 0;
  for (let f = 0; f < 60 * 8; f++) {
    rig.rebase();
    rig.update(dt, cmd, flat, (e) => {
      if (f > 60 * 3) steps.push(e);
    });
    // How far ahead of its hip each foot is (heading 0: forward is +z); over the steps it
    // averages out near zero, a foot as often behind as ahead.
    if (f > 60 * 3)
      for (const leg of g.legs) {
        const at = rig.jointWorld(jointIndex(d, leg.foot), _at);
        const hip = rig.jointWorld(jointIndex(d, leg.hip), _hip);
        sum += at.z - hip.z;
        n++;
      }
  }
  return sum / n;
}
