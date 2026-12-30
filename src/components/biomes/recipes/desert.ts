import { JUNGLE_GROUND } from '@/components/jungle/groundMaterial';
import { JUNGLE_LOOKS } from '@/components/jungle/timeOfDay';
import { addTrunk } from '@/components/jungle/trunks';

import { desertRocks } from '../landmarks/desertRocks';
import type { BiomeRecipe } from '../recipe';
import { desertFeed, desertKinds } from '../shapes/desert';
import { ARCHES, BUTTES, desert } from '../worlds/desert';

/**
 * The desert: a white sun, heat shimmer over the dunes, banded red rock, sand blowing in the
 * wind, the wind's moan and gusts; a cold clear night full of stars and crickets.
 */
export const desertRecipe: BiomeRecipe = {
  world: desert,
  shimmer: 0.0016,
  fog: [0.0014, 0.001],
  looks: {
    day: {
      ...JUNGLE_LOOKS.day,
      elevation: 1.15,
      azimuth: 0.3,
      sun: '#ffffff',
      sunIntensity: 3.1,
      skyTop: '#4a8ad0',
      skyHorizon: '#f0e4cc',
      hemiSky: '#dce8f8',
      hemiGround: '#a8784a',
      hemiIntensity: 1.3,
      fog: '#ecdcc0',
      glow: 0.7,
      disc: 1.2,
      gloom: '#8a7458',
      shafts: 0,
      lowFog: 0.15,
      saturation: 1.05,
      tint: '#fff8ee',
      lift: '#1a120a',
    },
    sunset: {
      ...JUNGLE_LOOKS.sunset,
      sun: '#ff8a40',
      skyTop: '#3c4c90',
      skyHorizon: '#ff9a58',
      fog: '#e89a68',
      shafts: 0,
      saturation: 1.15,
    },
    night: {
      ...JUNGLE_LOOKS.night,
      fog: '#1e2648',
      hemiGround: '#3a3040',
      shafts: 0,
      lowFog: 0.2,
    },
  },
  ground: {
    ...JUNGLE_GROUND,
    key: 'desert',
    grassA: 'vec3(0.86, 0.64, 0.42)',
    grassB: 'vec3(0.92, 0.72, 0.5)',
    grassDeep: 'vec3(0.8, 0.58, 0.38)',
    litterA: 'vec3(0.82, 0.62, 0.42)',
    litterB: 'vec3(0.88, 0.7, 0.48)',
    moss: 'vec3(0.72, 0.62, 0.4)',
    earthA: 'vec3(0.84, 0.6, 0.4)',
    earthB: 'vec3(0.9, 0.68, 0.46)',
    stoneA: 'vec3(0.74, 0.44, 0.3)',
    stoneB: 'vec3(0.86, 0.58, 0.4)',
    stoneDark: 'vec3(0.58, 0.34, 0.24)',
  },
  kinds: desertKinds,
  feed: { key: 'desert-feed', crown: desertFeed },
  landmark: () => {
    const h = desert.land.heightAt;
    const arches = ARCHES.map((a) => ({ ...a, y: h(a.x, a.z) }));
    const buttes = BUTTES.map((b) => ({ ...b, y: h(b.x, b.z) }));
    for (const b of buttes) addTrunk(b.x, b.z, b.r * 1.15);
    for (const a of arches) {
      for (const s of [-1, 1]) {
        const d = (a.span / 2) * s;
        addTrunk(a.x + Math.cos(a.yaw) * d, a.z - Math.sin(a.yaw) * d, a.height * 0.3);
      }
    }
    return desertRocks(arches, buttes);
  },
  air: [
    {
      key: 'sand',
      count: 700,
      half: 30,
      height: 2.2,
      below: 1.8,
      colors: ['#e8c898', '#f0d4a8', '#d8b080'],
      size: 0.12,
      fall: 0.05,
      wind: [6, 4.5],
      sway: 0.3,
      swaySpeed: 3,
      shape: 'streak',
      alpha: 0.55,
      day: 1,
      night: 0.4,
    },
  ],
  sound: {
    day: { wind: 0.6, gusts: 0.5, echo: 0.1 },
    night: { wind: 0.3, crickets: 0.5, howl: 0.15 },
  },
};
