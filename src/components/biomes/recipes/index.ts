import type { BiomeRecipe } from '../recipe';
import type { BiomeId } from '../world';

import { forestRecipe } from './forest';
import { taigaRecipe } from './taiga';

/** The biomes made so far. */
export const RECIPES: Partial<Record<BiomeId, BiomeRecipe>> = {
  forest: forestRecipe,
  taiga: taigaRecipe,
};
