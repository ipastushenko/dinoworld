import { Color } from 'three';

import { shared } from './groundMaterial';
import type { GroundTextures } from './groundTextures';
import { light as sceneLight } from './jungleLight';
import { state } from './jungleState';
import { live } from './timeOfDay';

const JUNGLE_SHALLOW = '#46c2b0';
const SHALLOW = new Color(JUNGLE_SHALLOW);

/** The shallows' colour by day: the jungle's clear turquoise unless a biome scene sets its own. */
export function setShallowWater(hex: string = JUNGLE_SHALLOW): void {
  SHALLOW.set(hex);
}
const tmp = new Color();

/** Feeds the shared uniforms: the baked patterns once, the time and the colours every frame. */
export const updateShared = {
  textures(t: GroundTextures): void {
    shared.uDetail.value = t.detail;
    shared.uRipples.value = t.ripples;
  },
  frame(dt: number): void {
    shared.uTime.value = (shared.uTime.value + dt) % 3600;
    // Deep water follows the time of day; the shallows are the same, lit up and greener.
    const deep = shared.uDeep.value.copy(live.water);
    const light = Math.min(1, live.sunIntensity / 2.6);
    // At night the shallows only just lighter than the deep water (they glowed turquoise).
    shared.uShallow.value
      .copy(deep)
      .lerp(tmp.copy(SHALLOW).multiplyScalar(0.2 + 0.8 * light), 0.65 * (1 - 0.6 * live.night));
    shared.uSkyTop.value.copy(live.skyTop);
    shared.uSkyHorizon.value.copy(live.skyHorizon);
    shared.uSun.value.copy(live.sun).multiplyScalar(Math.min(1, live.sunIntensity));
    shared.uSunDir.value.copy(live.sunDir);
    sceneLight.uSunDir.value.copy(live.sunDir);
    sceneLight.uGloom.value.copy(live.gloom);
    sceneLight.uLowFog.value = live.lowFog * (1 - 0.7 * state.view.air);
  },
};
