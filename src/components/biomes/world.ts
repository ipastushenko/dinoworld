import type { Polyline } from '@/components/jungle/jungleLayout';

import type { Land } from './landKit';
import type { Scatter } from './scatter';

/** The biomes that get a scene of their own (the jungle has its own page). */
export const BIOME_IDS = [
  'forest',
  'taiga',
  'meadow',
  'swamp',
  'lake',
  'desert',
  'snow',
  'rocks',
  'volcano',
] as const;
export type BiomeId = (typeof BIOME_IDS)[number];

export const isBiome = (s: string | null): s is BiomeId =>
  s !== null && (BIOME_IDS as readonly string[]).includes(s);

/** A place a flock circles over and the seats it lands on. */
export interface FlockPlan {
  cx: number;
  cz: number;
  height: number;
  /** Where the four sit (y: height above the ground there, or absolute with `abs`). */
  seats: readonly { x: number; z: number; y: number; abs?: boolean; heading: number }[];
  /** Colourings of the four (indices into the species' colourings). */
  colorings: readonly number[];
}

export interface ViewSpot {
  name: string;
  x: number;
  z: number;
  at: readonly [number, number];
  /** Eye height above the ground (default: walking). */
  up?: number;
  /** Height above the ground looked at, at `at` (default: eye level). */
  aim?: number;
}

/**
 * A biome's place, pure (no three.js scene parts), so the land worker can use it too: the land,
 * where one starts, the plants' layout, and the animals' ways.
 */
export interface BiomeWorld {
  id: BiomeId;
  land: Land;
  start: { x: number; z: number; yaw: number };
  plants: readonly Scatter[];
  /** The T-rex (and its youngster) walks this, back and forth. */
  rexTrail: Polyline;
  /** The long-necks' herd walks this. */
  herdTrail: Polyline;
  /** The colouring of the animals here (the child's choice: one per kind of land). */
  coloring: number;
  flock: FlockPlan;
  /** More flocks (the rocks' pterosaurs soaring over the pillars). */
  flocks?: readonly FlockPlan[];
  /** Spots for the pictures: the eye there, looking at a point (`aim`: height of it). */
  views: readonly ViewSpot[];
  /** Big crowns not among the plants (a landmark tree): their shade, top above the ground. */
  shades?: readonly { x: number; z: number; r: number; top: number }[];
}
