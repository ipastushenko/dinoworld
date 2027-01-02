import type { DinoColor, Species } from '@/game/types';
import type { SkyAround } from '@/game/world3d/skyAround';
import type { WeatherNow } from '@/game/world3d/weather';

/** Things the game loop finds out every frame, read by small animated parts of the scene. */
export const frameState = {
  /** Id of the building the hero stands in, or null. */
  insideBuilding: null as string | null,
  /** 0 at night … 1 at noon. */
  daylight: 1,
  /** Id of the wild dinosaur the dart gun aims at. */
  target: null as string | null,
  /** The weather here (see weather.ts), and a lightning flash fading out (0…1). */
  weather: { kind: 'clear', strength: 0, rainbow: 0 } as WeatherNow,
  flash: 0,
  /** Volcano and snow around the hero, for the sky (see skyAround.ts). */
  /** How many footprints were made so far (for the tests). */
  prints: 0,
  /** The nearest flock of birds (for the tests' pictures). */
  flock: { x: 0, y: 0, z: 0 },
  sky: { volcano: 0, volcanoDir: [0, 0], snow: 0, jungle: false, desert: false } as SkyAround,
  /** A kind seen for the first time hops in front of the hero (since: seconds, performance). */
  newKind: null as {
    species: Species;
    color: DinoColor;
    since: number;
    /** A lab hybrid: whose head it has. */
    parts?: Species;
  } | null,
  /** The show over the freed Dark Town, and who walks out of its gate. */
  show: null as { since: number; parade: Species[] } | null,
  /** Photo mode: the camera zooms in; `snap` asks for a picture at the next frame. */
  photo: { on: false, snap: false },
  /** The world clock (game seconds), for things that follow it (volcano eruptions). */
  time: 0,
  /** The nearest volcano: how much its eruption lights the sky (0…1) and shakes the camera. */
  volcano: { glow: 0, shake: 0, near: Infinity },
};
