import { JUNGLE_GROUND } from '@/components/jungle/groundMaterial';
import { JUNGLE_LOOKS } from '@/components/jungle/timeOfDay';
import { addTrunk } from '@/components/jungle/trunks';

import { snowRocks } from '../landmarks/snowRocks';
import type { BiomeRecipe } from '../recipe';
import { snowFeed, snowKinds } from '../shapes/snow';
import { CRAGS, PEAK, snow } from '../worlds/snow';

/**
 * The snow: a pale sky and blue shadows, the great snowy mountain, snowflakes drifting, the
 * blizzard's wind by day and wolves howling at night; the lake frozen pale.
 */
export const snowRecipe: BiomeRecipe = {
  world: snow,
  shallow: '#d4eaf4',
  fog: [0.0028, 0.0016],
  looks: {
    day: {
      ...JUNGLE_LOOKS.day,
      elevation: 0.5,
      azimuth: 0.7,
      sun: '#fff8f0',
      sunIntensity: 2.4,
      skyTop: '#7aa4d8',
      skyHorizon: '#e4ecf4',
      hemiSky: '#9cc0f0',
      hemiGround: '#c8d4e4',
      hemiIntensity: 1.3,
      fog: '#dde6f0',
      glow: 0.4,
      water: '#b8d4e4',
      gloom: '#7a90b8',
      shafts: 0.2,
      lowFog: 0.4,
      saturation: 1,
      tint: '#f4f8ff',
      lift: '#141c2c',
    },
    sunset: {
      ...JUNGLE_LOOKS.sunset,
      sun: '#ffb080',
      skyHorizon: '#f8b8a0',
      hemiGround: '#b8a8c0',
      fog: '#e0b8b0',
      water: '#c0a8c0',
      lowFog: 0.5,
    },
    night: {
      ...JUNGLE_LOOKS.night,
      hemiGround: '#4a5a80',
      fog: '#2a3860',
      water: '#4a5a80',
      lowFog: 0.5,
    },
  },
  ground: {
    ...JUNGLE_GROUND,
    key: 'snow',
    grassA: 'vec3(0.9, 0.92, 0.96)',
    grassB: 'vec3(0.96, 0.97, 0.99)',
    grassDeep: 'vec3(0.84, 0.88, 0.94)',
    litterA: 'vec3(0.86, 0.88, 0.92)',
    litterB: 'vec3(0.92, 0.93, 0.96)',
    moss: 'vec3(0.88, 0.9, 0.94)',
    earthA: 'vec3(0.78, 0.8, 0.86)',
    earthB: 'vec3(0.86, 0.87, 0.9)',
    mud: 'vec3(0.6, 0.62, 0.68)',
    sandA: 'vec3(0.88, 0.9, 0.94)',
    sandB: 'vec3(0.8, 0.84, 0.9)',
    bedShallow: 'vec3(0.8, 0.88, 0.94)',
    bedDeep: 'vec3(0.6, 0.72, 0.84)',
    stoneA: 'vec3(0.5, 0.52, 0.58)',
    stoneB: 'vec3(0.62, 0.64, 0.7)',
    stoneDark: 'vec3(0.4, 0.42, 0.48)',
  },
  kinds: snowKinds,
  feed: { key: 'snow-feed', crown: snowFeed },
  landmark: () => {
    const h = snow.land.heightAt;
    const crags = CRAGS.map((c) => ({ ...c, y: h(c.x, c.z) }));
    for (const c of crags) addTrunk(c.x, c.z, c.r * 0.9);
    return snowRocks({ ...PEAK, y: h(PEAK.x, PEAK.z) - 10 }, crags);
  },
  air: [
    {
      key: 'snowflakes',
      count: 900,
      half: 26,
      height: 20,
      below: 4,
      colors: ['#ffffff', '#eef4ff'],
      size: 0.08,
      fall: 1.1,
      wind: [0.8, 0.3],
      sway: 0.7,
      swaySpeed: 0.9,
      shape: 'flake',
      alpha: 0.95,
      day: 1,
      night: 0.8,
    },
  ],
  sound: {
    day: { wind: 0.6, gusts: 0.55, breeze: 0.2 },
    night: { wind: 0.4, gusts: 0.3, howl: 0.55 },
  },
};
