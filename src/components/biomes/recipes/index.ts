import type { BiomeRecipe } from '../recipe';
import type { BiomeId } from '../world';

import { desertRecipe } from './desert';
import { forestRecipe } from './forest';
import { lakeRecipe } from './lake';
import { meadowRecipe } from './meadow';
import { rocksRecipe } from './rocks';
import { snowRecipe } from './snow';
import { swampRecipe } from './swamp';
import { taigaRecipe } from './taiga';
import { volcanoRecipe } from './volcano';

/** Every biome. */
export const RECIPES: Partial<Record<BiomeId, BiomeRecipe>> = {
  forest: forestRecipe,
  taiga: taigaRecipe,
  meadow: meadowRecipe,
  swamp: swampRecipe,
  lake: lakeRecipe,
  desert: desertRecipe,
  rocks: rocksRecipe,
  snow: snowRecipe,
  volcano: volcanoRecipe,
};
