import { JUNGLE_GROUND } from '@/components/jungle/groundMaterial';
import { JUNGLE_LOOKS } from '@/components/jungle/timeOfDay';
import { addTrunk } from '@/components/jungle/trunks';

import { pillars } from '../landmarks/pillars';
import type { BiomeRecipe } from '../recipe';
import { mountainPineFeed, rocksKinds } from '../shapes/rocks';
import { screech } from '../sound';
import { PILLARS, rocks } from '../worlds/rocks';

/**
 * The rocks: clean sharp light and clear air, the stone pillars, pterosaurs soaring round them
 * (the motion in the air here), the wind in the gorge and their cries echoing.
 */
export const rocksRecipe: BiomeRecipe = {
  world: rocks,
  shallow: '#58b0c8',
  fog: [0.0013, 0.001],
  looks: {
    day: {
      ...JUNGLE_LOOKS.day,
      elevation: 0.85,
      azimuth: 0.9,
      sun: '#fffaf0',
      sunIntensity: 3,
      skyTop: '#2f74c8',
      skyHorizon: '#cfe2f4',
      hemiSky: '#c8dcf4',
      hemiGround: '#6a6458',
      hemiIntensity: 1.05,
      fog: '#cadcec',
      glow: 0.3,
      water: '#2a6a90',
      gloom: '#5a6a60',
      shafts: 0,
      lowFog: 0.1,
      saturation: 1.08,
      tint: '#ffffff',
      lift: '#080a10',
    },
    sunset: {
      ...JUNGLE_LOOKS.sunset,
      sun: '#ff9a50',
      fog: '#d8a080',
      shafts: 0,
    },
    night: {
      ...JUNGLE_LOOKS.night,
      fog: '#1c2848',
      shafts: 0,
      lowFog: 0.25,
    },
  },
  ground: {
    ...JUNGLE_GROUND,
    key: 'rocks',
    grassA: 'vec3(0.44, 0.5, 0.28)',
    grassB: 'vec3(0.58, 0.58, 0.36)',
    grassDeep: 'vec3(0.38, 0.44, 0.26)',
    litterA: 'vec3(0.5, 0.48, 0.4)',
    litterB: 'vec3(0.58, 0.56, 0.48)',
    moss: 'vec3(0.42, 0.48, 0.28)',
    earthA: 'vec3(0.56, 0.52, 0.44)',
    earthB: 'vec3(0.64, 0.6, 0.52)',
    stoneA: 'vec3(0.58, 0.57, 0.55)',
    stoneB: 'vec3(0.7, 0.68, 0.64)',
    stoneDark: 'vec3(0.42, 0.41, 0.4)',
  },
  kinds: rocksKinds,
  feed: { key: 'rocks-feed', crown: mountainPineFeed },
  landmark: () => {
    const h = rocks.land.heightAt;
    const list = PILLARS.map((p) => ({ ...p, y: h(p.x, p.z) }));
    for (const p of list) addTrunk(p.x, p.z, p.r * 1.1);
    return pillars(list);
  },
  air: [
    {
      // A few bits of grass seed and dust glinting in the clear air.
      key: 'motes',
      count: 120,
      half: 25,
      height: 8,
      below: 2,
      colors: ['#fff8e8'],
      size: 0.05,
      fall: 0.08,
      wind: [1.2, 0.4],
      sway: 0.5,
      swaySpeed: 0.7,
      shape: 'flake',
      alpha: 0.7,
      day: 1,
      night: 0,
    },
  ],
  sound: {
    day: { wind: 0.5, gusts: 0.45, echo: 0.35, lap: 0.1 },
    night: { wind: 0.35, gusts: 0.2, crickets: 0.3, howl: 0.25 },
    calls: [{ play: screech, day: 0.06, night: 0 }],
  },
};
