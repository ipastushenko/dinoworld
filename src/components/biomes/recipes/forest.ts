import { JUNGLE_GROUND } from '@/components/jungle/groundMaterial';
import { JUNGLE_LOOKS } from '@/components/jungle/timeOfDay';
import { addCanopy, addTrunk } from '@/components/jungle/trunks';

import { greatOak } from '../landmarks/greatOak';
import type { BiomeRecipe } from '../recipe';
import { forestKinds, oakFeed } from '../shapes/forest';
import { forest, GREAT_OAK } from '../worlds/forest';

/**
 * The broad-leaved forest: warm, golden light with sun spots, the greatest oak on the glade,
 * leaves falling, birds singing by day and crickets at night.
 */
export const forestRecipe: BiomeRecipe = {
  world: forest,
  fog: [0.0032, 0.0016],
  looks: {
    day: {
      ...JUNGLE_LOOKS.day,
      elevation: 0.8,
      sun: '#ffe9c0',
      sunIntensity: 2.7,
      skyTop: '#5a96d2',
      skyHorizon: '#e4e6d2',
      hemiSky: '#d2e2f0',
      hemiGround: '#6a5a2e',
      fog: '#d6d8b8',
      gloom: '#6f8050',
      shafts: 0.65,
      lowFog: 0.2,
      saturation: 1.1,
      tint: '#fff4e0',
      lift: '#141008',
    },
    sunset: {
      ...JUNGLE_LOOKS.sunset,
      sun: '#ff9a50',
      skyHorizon: '#f6b070',
      fog: '#dcaa80',
      gloom: '#8a6c56',
    },
    night: {
      ...JUNGLE_LOOKS.night,
      fog: '#25304a',
      gloom: '#6c7ab0',
    },
  },
  ground: {
    ...JUNGLE_GROUND,
    key: 'forest',
    grassA: 'vec3(0.33, 0.46, 0.2)',
    grassB: 'vec3(0.48, 0.55, 0.25)',
    grassDeep: 'vec3(0.3, 0.42, 0.2)',
    litterA: 'vec3(0.46, 0.34, 0.18)',
    litterB: 'vec3(0.6, 0.44, 0.22)',
    moss: 'vec3(0.34, 0.44, 0.2)',
  },
  kinds: forestKinds,
  feed: { key: 'forest-feed', crown: oakFeed },
  landmark: () => {
    const { x, z, height, crown } = GREAT_OAK;
    const y = forest.land.heightAt(x, z);
    addTrunk(x, z, 3.2);
    addCanopy(x, z, y + GREAT_OAK.top + 6, crown);
    return greatOak(x, y, z, height, crown);
  },
  air: [
    {
      key: 'leaves',
      count: 420,
      half: 26,
      height: 22,
      below: 4,
      colors: ['#d0902c', '#c06a24', '#e0b84a', '#9aa83c', '#b47a30'],
      size: 0.16,
      fall: 0.55,
      wind: [0.35, 0.15],
      sway: 0.9,
      swaySpeed: 1.1,
      shape: 'leaf',
      day: 1,
      night: 0.5,
    },
  ],
  sound: {
    day: { birds: 0.8, leaves: 0.35, breeze: 0.25 },
    night: { crickets: 0.7, leaves: 0.2, breeze: 0.15, howl: 0.1 },
  },
};
