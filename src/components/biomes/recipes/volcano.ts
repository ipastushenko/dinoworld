import { JUNGLE_GROUND } from '@/components/jungle/groundMaterial';
import { JUNGLE_LOOKS } from '@/components/jungle/timeOfDay';
import { rumble } from '@/game/audio/synth';

import { volcanoLandmark } from '../landmarks/volcano';
import type { BiomeRecipe } from '../recipe';
import { treeFernFeed, volcanoKinds } from '../shapes/volcano';
import { volcano } from '../worlds/volcano';

/**
 * The volcano: dark smoky air lit red from below, the volcano with its lava, ash falling and
 * sparks rising, its deep rumble and the lava's crackle and hiss.
 */
export const volcanoRecipe: BiomeRecipe = {
  world: volcano,
  fog: [0.0024, 0.0014],
  looks: {
    day: {
      ...JUNGLE_LOOKS.day,
      elevation: 0.5,
      azimuth: 0.6,
      sun: '#ffc890',
      sunIntensity: 1.7,
      skyTop: '#4a4448',
      skyHorizon: '#a87a64',
      hemiSky: '#8a7c78',
      hemiGround: '#a8482a',
      hemiIntensity: 1.15,
      fog: '#806258',
      glow: 0.5,
      water: '#3a3430',
      gloom: '#3a2a24',
      shafts: 0.15,
      lowFog: 0.3,
      saturation: 0.95,
      tint: '#fff0e4',
      lift: '#140a06',
    },
    sunset: {
      ...JUNGLE_LOOKS.sunset,
      sun: '#ff6a30',
      skyHorizon: '#c85a38',
      hemiGround: '#a83a1c',
      fog: '#8a4a38',
      lowFog: 0.35,
    },
    night: {
      ...JUNGLE_LOOKS.night,
      skyTop: '#0e0810',
      skyHorizon: '#3a1610',
      hemiSky: '#3a2a3a',
      hemiGround: '#8a2a12',
      fog: '#2a1410',
      water: '#3a1a10',
      lowFog: 0.35,
    },
  },
  ground: {
    ...JUNGLE_GROUND,
    key: 'volcano',
    grassA: 'vec3(0.34, 0.36, 0.24)',
    grassB: 'vec3(0.42, 0.42, 0.3)',
    grassDeep: 'vec3(0.28, 0.3, 0.2)',
    litterA: 'vec3(0.3, 0.28, 0.26)',
    litterB: 'vec3(0.38, 0.36, 0.33)',
    moss: 'vec3(0.32, 0.36, 0.22)',
    earthA: 'vec3(0.26, 0.24, 0.22)',
    earthB: 'vec3(0.34, 0.31, 0.28)',
    mud: 'vec3(0.2, 0.18, 0.17)',
    sandA: 'vec3(0.36, 0.33, 0.3)',
    sandB: 'vec3(0.3, 0.28, 0.26)',
    stoneA: 'vec3(0.2, 0.19, 0.19)',
    stoneB: 'vec3(0.28, 0.26, 0.25)',
    stoneDark: 'vec3(0.12, 0.11, 0.11)',
  },
  kinds: volcanoKinds,
  feed: { key: 'volcano-feed', crown: treeFernFeed },
  landmark: () => volcanoLandmark(volcano.land.heightAt),
  air: [
    {
      // Grey ash drifting down like snow.
      key: 'ash',
      count: 700,
      half: 30,
      height: 22,
      colors: ['#5a5654', '#7a7470', '#3e3a38'],
      size: 0.07,
      fall: 0.5,
      wind: [0.9, 0.3],
      sway: 0.6,
      swaySpeed: 0.8,
      shape: 'flake',
      alpha: 0.85,
      day: 1,
      night: 0.7,
    },
    {
      // Sparks rising from the hot ground, glowing.
      key: 'sparks',
      count: 160,
      half: 22,
      height: 14,
      below: 2,
      colors: ['#ffb040', '#ff6a1a', '#ffd070'],
      size: 0.06,
      fall: -1.4,
      wind: [0.6, 0.2],
      sway: 0.4,
      swaySpeed: 1.6,
      shape: 'dot',
      glow: true,
      blink: true,
      day: 0.6,
      night: 1,
    },
  ],
  sound: {
    day: { lava: 0.5, crackle: 0.45, fire: 0.3, wind: 0.3 },
    night: { lava: 0.6, crackle: 0.55, fire: 0.35, wind: 0.2, crickets: 0.12 },
    calls: [{ play: rumble, day: 0.025, night: 0.025 }],
  },
};
