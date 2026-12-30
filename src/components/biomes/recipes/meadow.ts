import { JUNGLE_GROUND } from '@/components/jungle/groundMaterial';
import { JUNGLE_LOOKS } from '@/components/jungle/timeOfDay';
import { addCanopy, addTrunk } from '@/components/jungle/trunks';

import { tallTrees } from '../landmarks/tallTrees';
import type { BiomeRecipe } from '../recipe';
import { lindenCrown, lindenFeed, lindenTrunk, meadowKinds } from '../shapes/meadow';
import { lark } from '../sound';
import { LINDEN, meadow } from '../worlds/meadow';

/**
 * The meadow: bright light and clear air (one sees far), waves of wind over the grass,
 * grasshoppers and a lark by day, crickets at night, the old linden on the hill.
 */
export const meadowRecipe: BiomeRecipe = {
  world: meadow,
  fog: [0.0011, 0.0009],
  looks: {
    day: {
      ...JUNGLE_LOOKS.day,
      elevation: 1.0,
      azimuth: 0.4,
      sun: '#fff6e2',
      sunIntensity: 2.9,
      skyTop: '#3f86d8',
      skyHorizon: '#c6e0f2',
      hemiSky: '#cfe4ff',
      hemiGround: '#6a7a30',
      fog: '#cfe2ee',
      glow: 0.3,
      water: '#3a86a0',
      gloom: '#5e7a40',
      shafts: 0,
      lowFog: 0.05,
      saturation: 1.18,
      tint: '#fffaf0',
      lift: '#101408',
    },
    sunset: {
      ...JUNGLE_LOOKS.sunset,
      elevation: 0.1,
      sun: '#ffa050',
      skyHorizon: '#ffb070',
      fog: '#e8b088',
      lowFog: 0.15,
      shafts: 0,
    },
    night: {
      ...JUNGLE_LOOKS.night,
      fog: '#24345a',
      lowFog: 0.3,
      shafts: 0,
    },
  },
  ground: {
    ...JUNGLE_GROUND,
    key: 'meadow',
    grassA: 'vec3(0.38, 0.52, 0.2)',
    grassB: 'vec3(0.56, 0.62, 0.26)',
    grassDeep: 'vec3(0.32, 0.46, 0.18)',
    litterA: 'vec3(0.44, 0.46, 0.22)',
    litterB: 'vec3(0.54, 0.52, 0.26)',
    moss: 'vec3(0.4, 0.52, 0.2)',
  },
  kinds: meadowKinds,
  feed: { key: 'meadow-feed', crown: lindenFeed },
  landmark: () => {
    const { x, z, height, crown, depth } = LINDEN;
    const y = meadow.land.heightAt(x, z);
    addTrunk(x, z, 1.6);
    addCanopy(x, z, y + height + 6, crown / 2);
    return tallTrees(
      'meadow-linden',
      [{ x, y, z, height, thick: 3.2, crown, depth }],
      lindenTrunk(),
      lindenCrown(),
      { crown: false, canopy: false, wind: 0.2, windHeight: 25, flutter: 0.04 },
    );
  },
  air: [
    {
      // Seeds and fluff blown over the field, glinting.
      key: 'fluff',
      count: 260,
      half: 30,
      height: 10,
      below: 2,
      colors: ['#fffbe8', '#f4f0d8'],
      size: 0.07,
      fall: 0.05,
      wind: [1.4, 0.7],
      sway: 0.6,
      swaySpeed: 0.8,
      shape: 'flake',
      alpha: 0.9,
      day: 1,
      night: 0,
    },
  ],
  sound: {
    day: { crickets: 0.8, breeze: 0.4, wind: 0.15, birds: 0.2 },
    night: { crickets: 1, breeze: 0.2 },
    calls: [{ play: lark, day: 0.08, night: 0 }],
  },
};
