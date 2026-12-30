import type { BiomeId, BiomeWorld } from '../world';

import { desert } from './desert';
import { forest } from './forest';
import { lake } from './lake';
import { meadow } from './meadow';
import { rocks } from './rocks';
import { snow } from './snow';
import { swamp } from './swamp';
import { taiga } from './taiga';
import { volcano } from './volcano';

/** Every biome's place (pure: the land worker uses it too). */
export const WORLDS: Partial<Record<BiomeId, BiomeWorld>> = {
  forest,
  taiga,
  meadow,
  swamp,
  lake,
  desert,
  rocks,
  snow,
  volcano,
};
