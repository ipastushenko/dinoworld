import type { BiomeId } from '@/components/biomes/world';
import type { Biome } from '@/game/world3d/noise';

/** The showcase place (and its look) of a game biome; the jungle takes the forest's look. */
export const SCENE_OF: Record<Biome, BiomeId> = {
  forest: 'forest',
  pine: 'taiga',
  meadow: 'meadow',
  rocky: 'rocks',
  lake: 'lake',
  desert: 'desert',
  swamp: 'swamp',
  jungle: 'forest',
  snow: 'snow',
  volcano: 'volcano',
};

/** Night for lamps and windows: dusk to dawn, with a little hysteresis kept by the caller. */
export const isNight = (daylight: number, wasNight: boolean) => daylight < (wasNight ? 0.4 : 0.3);
