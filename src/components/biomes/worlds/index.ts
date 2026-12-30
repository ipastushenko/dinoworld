import type { BiomeId, BiomeWorld } from '../world';

import { forest } from './forest';
import { lake } from './lake';
import { meadow } from './meadow';
import { swamp } from './swamp';
import { taiga } from './taiga';

/** Every biome's place (pure: the land worker uses it too). */
export const WORLDS: Partial<Record<BiomeId, BiomeWorld>> = { forest, taiga, meadow, swamp, lake };
