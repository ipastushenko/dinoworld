import { JUNGLE_GROUND } from '@/components/jungle/groundMaterial';
import { JUNGLE_LOOKS } from '@/components/jungle/timeOfDay';
import { addTrunk } from '@/components/jungle/trunks';

import { deadTrees } from '../landmarks/deadTrees';
import type { BiomeRecipe } from '../recipe';
import { swampKinds, willowFeed } from '../shapes/swamp';
import { bubbles } from '../sound';
import { DEAD_TREES, swamp } from '../worlds/swamp';

/**
 * The swamp: murky yellow-green light and thick air, dark still water, grey dead trees,
 * bubbles by day and fireflies at night, frogs croaking and pools bubbling.
 */
export const swampRecipe: BiomeRecipe = {
  world: swamp,
  shallow: '#6a7436',
  fog: [0.0062, 0.0036],
  looks: {
    day: {
      ...JUNGLE_LOOKS.day,
      elevation: 0.75,
      sun: '#f2ecc0',
      sunIntensity: 2.1,
      skyTop: '#7c9a8c',
      skyHorizon: '#c8cca0',
      hemiSky: '#c8d0a8',
      hemiGround: '#4a4a24',
      hemiIntensity: 1.25,
      fog: '#b4b88c',
      glow: 0.5,
      water: '#3f4a26',
      gloom: '#5a6438',
      shafts: 0.3,
      lowFog: 0.8,
      saturation: 0.92,
      tint: '#f8f4dc',
      lift: '#12140a',
    },
    sunset: {
      ...JUNGLE_LOOKS.sunset,
      sun: '#ffb070',
      skyTop: '#5a5a70',
      skyHorizon: '#d8a070',
      fog: '#b89870',
      water: '#4a3a2a',
      lowFog: 0.9,
    },
    night: {
      ...JUNGLE_LOOKS.night,
      fog: '#1e2a30',
      skyHorizon: '#2a3a4a',
      water: '#121c20',
      lowFog: 0.9,
    },
  },
  ground: {
    ...JUNGLE_GROUND,
    key: 'swamp',
    grassA: 'vec3(0.38, 0.42, 0.18)',
    grassB: 'vec3(0.5, 0.5, 0.22)',
    grassDeep: 'vec3(0.3, 0.34, 0.16)',
    litterA: 'vec3(0.34, 0.3, 0.18)',
    litterB: 'vec3(0.42, 0.36, 0.2)',
    moss: 'vec3(0.36, 0.44, 0.18)',
    earthA: 'vec3(0.4, 0.34, 0.22)',
    earthB: 'vec3(0.46, 0.4, 0.26)',
    mud: 'vec3(0.2, 0.18, 0.1)',
    sandA: 'vec3(0.4, 0.38, 0.24)',
    sandB: 'vec3(0.34, 0.32, 0.22)',
    bedShallow: 'vec3(0.17, 0.17, 0.09)',
    bedDeep: 'vec3(0.05, 0.06, 0.035)',
  },
  kinds: swampKinds,
  feed: { key: 'swamp-feed', crown: willowFeed },
  landmark: () => {
    const h = swamp.land.heightAt;
    const trees = DEAD_TREES.map((t) => ({ ...t, y: h(t.x, t.z) }));
    for (const t of trees) addTrunk(t.x, t.z, t.height * 0.05 + 0.3);
    return deadTrees(trees);
  },
  air: [
    {
      key: 'bubbles',
      count: 90,
      half: 22,
      height: 2.5,
      below: 1.9,
      colors: ['#e8f0d0'],
      size: 0.1,
      fall: -0.35,
      wind: [0.05, 0.02],
      sway: 0.05,
      swaySpeed: 2,
      shape: 'flake',
      alpha: 0.55,
      day: 1,
      night: 0.3,
    },
    {
      key: 'fireflies',
      count: 160,
      half: 35,
      height: 8,
      below: 2,
      colors: ['#d8ff70', '#f0ff90', '#b0ff60'],
      size: 0.16,
      fall: 0,
      wind: [0.1, 0.05],
      sway: 1.4,
      swaySpeed: 0.4,
      shape: 'dot',
      glow: true,
      blink: true,
      day: 0,
      night: 1,
    },
  ],
  sound: {
    day: { frogs: 0.6, drips: 0.25, breeze: 0.15, birds: 0.1 },
    night: { frogs: 1, crickets: 0.6, drips: 0.2 },
    calls: [{ play: bubbles, day: 0.25, night: 0.15 }],
  },
};
