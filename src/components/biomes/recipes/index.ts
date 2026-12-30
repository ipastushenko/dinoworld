import type { BiomeRecipe } from '../recipe';
import type { BiomeId } from '../world';

import { forestRecipe } from './forest';

/** The biomes made so far. */
export const RECIPES: Partial<Record<BiomeId, BiomeRecipe>> = {
  forest: forestRecipe,
};
