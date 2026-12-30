import { Group } from 'three';

import { JUNGLE_GROUND } from '@/components/jungle/groundMaterial';
import { JUNGLE_LOOKS } from '@/components/jungle/timeOfDay';

import type { BiomeRecipe } from '../recipe';
import { lakeKinds, willowTopFeed } from '../shapes/lake';
import { duck } from '../sound';
import { lake } from '../worlds/lake';

/**
 * The lake: soft light and glints on the wide water (the big form is the water itself),
 * dragonflies darting low, the water lapping, ducks calling, frogs at night.
 */
export const lakeRecipe: BiomeRecipe = {
  world: lake,
  shallow: '#62c0b8',
  fog: [0.0018, 0.0013],
  looks: {
    day: {
      ...JUNGLE_LOOKS.day,
      elevation: 0.55,
      azimuth: 3.1,
      sun: '#fff0d8',
      sunIntensity: 2.4,
      skyTop: '#6a9ed6',
      skyHorizon: '#dce8ee',
      hemiSky: '#d4e4f4',
      hemiGround: '#5a6a40',
      fog: '#d2e0e4',
      glow: 0.55,
      water: '#2a6688',
      gloom: '#5a7a58',
      shafts: 0.2,
      lowFog: 0.3,
      saturation: 1.05,
      tint: '#fffaf2',
      lift: '#0c1216',
    },
    sunset: {
      ...JUNGLE_LOOKS.sunset,
      azimuth: 3.0,
      water: '#4a5a88',
    },
    night: {
      ...JUNGLE_LOOKS.night,
      water: '#101e3a',
    },
  },
  ground: {
    ...JUNGLE_GROUND,
    key: 'lake',
    grassA: 'vec3(0.34, 0.48, 0.22)',
    grassB: 'vec3(0.5, 0.58, 0.28)',
    sandA: 'vec3(0.76, 0.7, 0.54)',
    sandB: 'vec3(0.62, 0.58, 0.48)',
    bedShallow: 'vec3(0.6, 0.56, 0.42)',
  },
  kinds: lakeKinds,
  feed: { key: 'lake-feed', crown: willowTopFeed },
  landmark: () => new Group(),
  air: [
    {
      key: 'dragonflies',
      count: 36,
      half: 24,
      height: 3,
      below: 1.4,
      colors: ['#3aa0e0', '#40d0c0', '#e04a3a'],
      size: 0.2,
      fall: 0,
      wind: [0.6, -0.4],
      sway: 3.5,
      swaySpeed: 1.6,
      shape: 'streak',
      day: 1,
      night: 0,
    },
    {
      key: 'fireflies',
      count: 60,
      half: 30,
      height: 5,
      below: 1,
      colors: ['#e8ff90'],
      size: 0.13,
      fall: 0,
      wind: [0.05, 0.05],
      sway: 1,
      swaySpeed: 0.4,
      shape: 'dot',
      glow: true,
      blink: true,
      day: 0,
      night: 1,
    },
  ],
  sound: {
    day: { lap: 0.7, breeze: 0.3, birds: 0.35, leaves: 0.15 },
    night: { lap: 0.6, frogs: 0.6, crickets: 0.4 },
    calls: [{ play: duck, day: 0.07, night: 0.01 }],
  },
};
