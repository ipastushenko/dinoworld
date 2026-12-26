import type { Biome } from '@/game/world3d/noise';

/** The colour of each biome on the minimap and the big map. */
export const BIOME_COLORS: Record<Biome, string> = {
  forest: '#4f8f36',
  pine: '#3c6e33',
  meadow: '#8cc152',
  rocky: '#8d8f80',
  lake: '#d8c48a',
  desert: '#e0c080',
  swamp: '#5d6e3a',
  jungle: '#2f8a2c',
  snow: '#eef3f6',
  volcano: '#4a403a',
};
export const WATER_COLOR = '#3b8fd0';
export const ROAD_COLOR = '#d9b77a';
