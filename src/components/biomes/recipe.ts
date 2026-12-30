import type { Object3D } from 'three';

import { Trail } from '@/components/jungle/creatures/family';
import type { HerdSetup } from '@/components/jungle/creatures/herd';
import type { FeedStyle } from '@/components/jungle/creatures/leafBranch';
import type { GroundPalette } from '@/components/jungle/groundMaterial';
import type { Look, TimeName } from '@/components/jungle/timeOfDay';

import type { AirSpec } from './Air';
import type { KindDraw } from './plantField';
import type { BiomeSound } from './sound';
import type { BiomeWorld } from './world';

/**
 * Everything a biome scene is made of, by the recipe: its own fog and light, one big form seen
 * from far, one motion in the air, its own sound, and two or three kinds of plants. The place
 * itself (`world`) is pure data shared with the land worker; the rest is for the main thread.
 */
export interface BiomeRecipe {
  world: BiomeWorld;
  looks: Record<TimeName, Look>;
  ground: GroundPalette;
  /** The shallow water's colour by day (the jungle's turquoise if not given). */
  shallow?: string;
  /** Heat shimmer in the air (a desert's), strength. */
  shimmer?: number;
  /** Fog density walking and flying. */
  fog: readonly [number, number];
  kinds: () => KindDraw[];
  /** The big form, made once; placed in the world already. */
  landmark: () => Object3D;
  air: readonly AirSpec[];
  sound: BiomeSound;
  /** The trees the long-necks eat from: one of the biome's own. */
  feed: FeedStyle;
}

/** The three kinds of dinosaurs on the biome's own ways, in its colouring. */
export function biomeHerd(world: BiomeWorld, feed?: FeedStyle): HerdSetup {
  return (herd, { trex, diplo, ptero, diploYoung, trexYoung }) => {
    const col = world.coloring;
    herd.families.push(
      herd.family(
        new Trail(world.rexTrail),
        [
          ['rex', trex, col, false],
          ['rex-young', trexYoung, col, true],
        ],
        { speed: trex.desc.gait.speed, eats: false, roars: true, shy: false, margin: 4 },
        0.35,
      ),
    );
    herd.herd = herd.family(
      new Trail(world.herdTrail),
      [
        ['diplodocus', diplo, col, false],
        ['diplodocus-young-1', diploYoung, col, true],
        ['diplodocus-2', diplo, col, false],
        ['diplodocus-young-2', diploYoung, col, true],
        ['diplodocus-3', diplo, col, false],
      ],
      { speed: diplo.desc.gait.speed, eats: true, roars: false, shy: true, margin: 3 },
      0.62,
    );
    herd.families.push(herd.herd);
    herd.feedStyle = feed;
    herd.plantFeedTrees(herd.herd, diplo);

    const h = world.land.heightAt;
    const plans = [world.flock, ...(world.flocks ?? [])];
    const all = plans.map((f) =>
      f.seats.map((s) => ({
        x: s.x,
        z: s.z,
        y: s.abs ? s.y : h(s.x, s.z) + s.y,
        heading: s.heading,
      })),
    );
    const seats = all.flat();
    herd.seats = seats;
    herd.pteroGround = (x, z) => {
      for (const s of seats) if ((x - s.x) ** 2 + (z - s.z) ** 2 < 1.6) return s.y;
      return h(x, z);
    };
    plans.forEach((f, k) => {
      herd.flocks.push(
        herd.flock(
          ptero,
          all[k] ?? [],
          [...f.colorings],
          k * 4,
          { cx: f.cx, cz: f.cz, height: f.height },
          50 + k * 12,
          45 + k * 20,
        ),
      );
    });
  };
}
