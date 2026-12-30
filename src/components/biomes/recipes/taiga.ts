import { JUNGLE_GROUND } from '@/components/jungle/groundMaterial';
import { crownGeometry } from '@/components/jungle/plantShapes';
import { JUNGLE_LOOKS } from '@/components/jungle/timeOfDay';
import { addCanopy, addTrunk } from '@/components/jungle/trunks';

import { tallTrees } from '../landmarks/tallTrees';
import type { BiomeRecipe } from '../recipe';
import { tinted } from '../shapes/common';
import { oldPineTrunk, spruceFeed, taigaKinds } from '../shapes/taiga';
import { woodpecker } from '../sound';
import { OLD_PINES, taiga } from '../worlds/taiga';

/**
 * The pine forest: cool blue haze, dark spruces, mist drifting between the trunks, the old
 * pines on the hill, wind in the crowns and a woodpecker; wolves far off at night.
 */
export const taigaRecipe: BiomeRecipe = {
  world: taiga,
  shallow: '#4a8a8c',
  fog: [0.0048, 0.0026],
  looks: {
    day: {
      ...JUNGLE_LOOKS.day,
      elevation: 0.7,
      azimuth: 0.9,
      sun: '#eef2ff',
      sunIntensity: 2.3,
      skyTop: '#6d93bd',
      skyHorizon: '#c9d6df',
      hemiSky: '#c4d4e6',
      hemiGround: '#3c4a40',
      hemiIntensity: 1.25,
      fog: '#aebfcc',
      glow: 0.25,
      water: '#2c4f5e',
      gloom: '#5a7470',
      shafts: 0.75,
      lowFog: 0.6,
      saturation: 0.95,
      tint: '#eef4ff',
      lift: '#0c1418',
    },
    sunset: {
      ...JUNGLE_LOOKS.sunset,
      sun: '#ffb48a',
      skyTop: '#4a5a8c',
      skyHorizon: '#e8a8a0',
      hemiSky: '#a8a8c0',
      fog: '#b8a4b0',
      gloom: '#6a6070',
      lowFog: 0.7,
      saturation: 0.98,
    },
    night: {
      ...JUNGLE_LOOKS.night,
      fog: '#1c2840',
      gloom: '#5c6c9c',
      lowFog: 0.7,
    },
  },
  ground: {
    ...JUNGLE_GROUND,
    key: 'taiga',
    grassA: 'vec3(0.3, 0.4, 0.24)',
    grassB: 'vec3(0.42, 0.48, 0.3)',
    grassDeep: 'vec3(0.24, 0.34, 0.22)',
    litterA: 'vec3(0.36, 0.28, 0.2)',
    litterB: 'vec3(0.46, 0.36, 0.24)',
    moss: 'vec3(0.34, 0.48, 0.24)',
    earthA: 'vec3(0.5, 0.42, 0.32)',
    earthB: 'vec3(0.58, 0.5, 0.38)',
    stoneA: 'vec3(0.46, 0.46, 0.46)',
    stoneB: 'vec3(0.6, 0.6, 0.58)',
  },
  kinds: taigaKinds,
  feed: { key: 'taiga-feed', crown: spruceFeed },
  landmark: () => {
    const h = taiga.land.heightAt;
    for (const p of OLD_PINES) {
      addTrunk(p.x, p.z, 1.1);
      addCanopy(p.x, p.z, h(p.x, p.z) + p.height + 6, 10);
    }
    const crown = tinted(crownGeometry(6, 1, 1), [0.42, 0.6, 0.42]);
    return tallTrees(
      'taiga-old-pine',
      OLD_PINES.map((p) => ({
        x: p.x,
        y: h(p.x, p.z),
        z: p.z,
        height: p.height,
        thick: 2.6,
        crown: 20,
        depth: 8,
      })),
      oldPineTrunk(),
      crown,
      { crown: false, canopy: false },
    );
  },
  air: [
    {
      key: 'mist',
      count: 110,
      half: 60,
      height: 7,
      below: 4,
      near: 14,
      colors: ['#e4ecf2', '#d6e0e8'],
      size: 22,
      fall: 0,
      wind: [0.35, 0.12],
      sway: 1.5,
      swaySpeed: 0.15,
      shape: 'puff',
      alpha: 0.2,
      day: 1,
      night: 0.55,
    },
  ],
  sound: {
    day: { wind: 0.35, gusts: 0.3, birds: 0.25, breeze: 0.15 },
    night: { wind: 0.3, gusts: 0.2, howl: 0.35, crickets: 0.1 },
    calls: [{ play: woodpecker, day: 0.05, night: 0 }],
  },
};
