import { Color, type FogExp2, type Vector3 } from 'three';

import { state as jungleState } from '@/components/jungle/jungleState';
import { live } from '@/components/jungle/timeOfDay';
import { frameState } from '@/components/three/frameState';
import { skyColors } from '@/components/three/skyColors';
import type { Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { PLACE_AIR, placeLook } from './biomeAir';

export const BIOMES = Object.keys(PLACE_AIR) as Biome[];
const RAIN_GREY = new Color('#7d8794');
const FOG_GREY = new Color('#b9c1c6');
const FLASH = new Color('#eef2ff');
const tmp = new Color();

/** How the places around the hero weigh, eased so that a border crossing is soft. */
const around = {
  wait: 0,
  want: Object.fromEntries(BIOMES.map((b) => [b, 0])) as Record<Biome, number>,
  have: Object.fromEntries(BIOMES.map((b) => [b, 0])) as Record<Biome, number>,
  first: true,
  a: 'forest' as Biome,
  b: 'forest' as Biome,
  t: 0,
  /** The haze of the places here, walking and flying (the showcases' own numbers). */
  fog: 0.0026,
  fogFly: 0.0019,
  gloom: 0,
};

/** Thicker air in fog, rain and storms. */
function weatherFog(): number {
  const w = frameState.weather;
  const k =
    w.kind === 'fog'
      ? 2.6
      : w.kind === 'storm'
        ? 1.8
        : w.kind === 'rain'
          ? 1.5
          : w.kind === 'cloudy'
            ? 1.1
            : 1;
  return 1 + (k - 1) * w.strength;
}

function weatherGloom(): number {
  const w = frameState.weather;
  const k =
    w.kind === 'storm'
      ? 0.8
      : w.kind === 'rain'
        ? 0.6
        : w.kind === 'fog'
          ? 0.45
          : w.kind === 'cloudy'
            ? 0.28
            : 0;
  return w.strength * k;
}

/** The next frame takes the places around as they are, without easing (showcases jump). */
export function airSnap(): void {
  around.first = true;
  around.wait = 0;
}

/** How much the place `b` counts where the hero stands (for the air's moving things). */
export function placeWeight(b: Biome): number {
  return around.have[b];
}

/** How dark the clouds make it now (0…1), for the lights of the game. */
export function airGloom(): number {
  return around.gloom;
}

/**
 * The look of the moment in the big world: the light, the sky and the haze of the places
 * around the hero at the game's hour, greyed by the weather and lit up by lightning. Sets
 * `live` (which the land, the water, the plants and the sky read) and the scene's fog.
 */
export function airFrame(
  world: World,
  x: number,
  z: number,
  hour: number,
  sun: Vector3,
  flying: boolean,
  haze: number,
  fog: FogExp2 | null,
  dt: number,
): void {
  const s = around;
  s.wait -= dt;
  if (s.wait <= 0) {
    s.wait = 0.4;
    for (const b of BIOMES) s.want[b] = 0;
    const m = world.biomeMix(x, z);
    s.want[m.biome] += 1 - m.t;
    s.want[m.other] += m.t;
  }
  const k = s.first ? 1 : Math.min(1, dt * 0.6);
  s.first = false;
  let a: Biome = 'forest';
  let b: Biome = 'forest';
  let wa = -1;
  let wb = -1;
  let fogK = 0;
  let fogFly = 0;
  let sum = 0;
  for (const p of BIOMES) {
    const w = (s.have[p] += (s.want[p] - s.have[p]) * k);
    fogK += w * PLACE_AIR[p].fog[0];
    fogFly += w * PLACE_AIR[p].fog[1];
    sum += w;
    if (w > wa) {
      b = a;
      wb = wa;
      a = p;
      wa = w;
    } else if (w > wb) {
      b = p;
      wb = w;
    }
  }
  s.a = a;
  s.b = b;
  s.t = wb > 0 ? wb / Math.max(1e-3, wa + wb) : 0;
  s.fog = fogK / Math.max(1e-3, sum);
  s.fogFly = fogFly / Math.max(1e-3, sum);
  placeLook(a, b, s.t, hour, sun, live);

  // Clouds, rain and fog grey the sky and dim the sun; lightning lights it all up.
  const gloom = weatherGloom();
  s.gloom = gloom;
  const day = 1 - live.night;
  if (gloom > 0.001) {
    const grey = frameState.weather.kind === 'fog' ? FOG_GREY : RAIN_GREY;
    live.skyHorizon.lerp(tmp.copy(grey).multiplyScalar(0.35 + 0.65 * day), gloom);
    live.skyTop.lerp(tmp.copy(grey).multiplyScalar(0.3 + 0.6 * day), gloom);
    live.fog.lerp(tmp.copy(grey).multiplyScalar(0.35 + 0.65 * day), gloom * 0.8);
    live.sunIntensity *= 1 - gloom * 0.85;
    live.hemiIntensity *= 1 - gloom * 0.5;
    live.shafts *= 1 - gloom;
  }
  const f = frameState.flash;
  if (f > 0) {
    live.skyHorizon.lerp(FLASH, f * 0.5);
    live.skyTop.lerp(FLASH, f * 0.4);
    live.fog.lerp(FLASH, f * 0.3);
    live.hemiIntensity += f * 0.9;
  }
  // The old sky's colours, for what still reads them (the sun's rays in the jungle).
  skyColors.sunDir.copy(live.sunDir);
  skyColors.top.copy(live.skyTop);
  skyColors.horizon.copy(live.skyHorizon);
  skyColors.sun.copy(live.sun);
  skyColors.sunStrength = live.disc * day * (1 - gloom);

  jungleState.view.air += ((flying ? 1 : 0) - jungleState.view.air) * Math.min(1, dt * 1.5);
  if (fog) {
    // In the air the haze thins, as in the showcases (they see farther from above).
    const air = jungleState.view.air;
    fog.density = (s.fog + (s.fogFly - s.fog) * air) * haze * weatherFog();
    fog.color.copy(live.fog);
  }
}
