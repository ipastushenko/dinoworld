import { Color, Vector3 } from 'three';

/** Day, sunset and night: the light, the sky and the air of the jungle. */
export type TimeName = 'day' | 'sunset' | 'night';
export const TIMES: readonly TimeName[] = ['day', 'sunset', 'night'];

export interface Look {
  /** Sun (or moon) height above the horizon and direction, radians. */
  elevation: number;
  azimuth: number;
  sun: string;
  sunIntensity: number;
  skyTop: string;
  skyHorizon: string;
  /** Hemisphere light: from the sky and bounced from the ground (coloured shadows). */
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fog: string;
  /** Glow around the sun on the sky, 0..1. */
  glow: number;
  /** How bright the sun's disc is on the sky. */
  disc: number;
  water: string;
  /** Ambient light under the crowns (multiplies the sky light): the green gloom. */
  gloom: string;
  /** Sun rays in the haze under the crowns, 0..1. */
  shafts: number;
  /** Low haze near water and in hollows, 0..1. */
  lowFog: number;
  /** 0 by day, 1 at night (fireflies instead of pollen; butterflies sleep). */
  night: number;
  /** Final grade: saturation, colour of the light, lift of the shadows. */
  saturation: number;
  tint: string;
  lift: string;
}

export const JUNGLE_LOOKS: Record<TimeName, Look> = {
  day: {
    elevation: 0.95,
    azimuth: 0.6,
    sun: '#fff3dc',
    sunIntensity: 2.6,
    skyTop: '#4f93d6',
    skyHorizon: '#cde6ea',
    hemiSky: '#bfe0ff',
    hemiGround: '#5d6b2c',
    hemiIntensity: 1.2,
    fog: '#bcd8d4',
    glow: 0.35,
    disc: 1,
    water: '#2f7f86',
    gloom: '#33573a',
    shafts: 0.55,
    lowFog: 0.35,
    night: 0,
    saturation: 1.12,
    tint: '#fffaf0',
    lift: '#0a1410',
  },
  sunset: {
    elevation: 0.12,
    azimuth: 2.3,
    sun: '#ffa060',
    sunIntensity: 2.2,
    skyTop: '#4b5d9c',
    skyHorizon: '#f6a56b',
    hemiSky: '#c4a696',
    hemiGround: '#4f4030',
    hemiIntensity: 1.1,
    fog: '#d8a184',
    glow: 1,
    disc: 1,
    water: '#3b5778',
    gloom: '#6a4f5a',
    shafts: 0.8,
    lowFog: 0.5,
    night: 0,
    saturation: 1.08,
    tint: '#fff0e0',
    lift: '#160c18',
  },
  night: {
    elevation: 0.75,
    azimuth: -1.2,
    // Moonlight: bright enough to see everything (the spec), blue and soft.
    sun: '#b4ccff',
    sunIntensity: 1.2,
    skyTop: '#081027',
    skyHorizon: '#24395f',
    hemiSky: '#5470b0',
    hemiGround: '#26323a',
    hemiIntensity: 1.1,
    fog: '#223150',
    glow: 0.25,
    disc: 0.6,
    water: '#14253f',
    gloom: '#7286bb',
    shafts: 0.12,
    lowFog: 0.55,
    night: 1,
    saturation: 0.95,
    tint: '#e8f0ff',
    lift: '#121d3a',
  },
};

/** The looks in use: the jungle's, unless a biome scene puts in its own (`setLooks`). */
let LOOKS: Record<TimeName, Look> = JUNGLE_LOOKS;

export function setLooks(looks: Record<TimeName, Look>): void {
  LOOKS = looks;
  blendLook('day', 'day', 1, live);
}

/** The look right now, blended between two times while it changes. */
export interface LiveLook {
  sunDir: Vector3;
  sun: Color;
  sunIntensity: number;
  skyTop: Color;
  skyHorizon: Color;
  hemiSky: Color;
  hemiGround: Color;
  hemiIntensity: number;
  fog: Color;
  glow: number;
  disc: number;
  water: Color;
  gloom: Color;
  shafts: number;
  lowFog: number;
  night: number;
  saturation: number;
  tint: Color;
  lift: Color;
}

export const newLiveLook = (): LiveLook => ({
  sunDir: new Vector3(0, 1, 0),
  sun: new Color(),
  sunIntensity: 1,
  skyTop: new Color(),
  skyHorizon: new Color(),
  hemiSky: new Color(),
  hemiGround: new Color(),
  hemiIntensity: 1,
  fog: new Color(),
  glow: 0,
  disc: 1,
  water: new Color(),
  gloom: new Color(),
  shafts: 0,
  lowFog: 0,
  night: 0,
  saturation: 1,
  tint: new Color(),
  lift: new Color(),
});

const ca = new Color();
const cb = new Color();
const mixColor = (out: Color, a: string, b: string, t: number) =>
  out.copy(ca.set(a)).lerp(cb.set(b), t);

const dirOf = (out: Vector3, l: Look) =>
  out.set(
    Math.cos(l.elevation) * Math.sin(l.azimuth),
    Math.sin(l.elevation),
    Math.cos(l.elevation) * Math.cos(l.azimuth),
  );
const da = new Vector3();
const db = new Vector3();

/** Fills `out` with the look `t` (0..1) of the way from one time to another. No new objects. */
export function blendLook(from: TimeName, to: TimeName, t: number, out: LiveLook): LiveLook {
  return blendLooks(LOOKS, from, to, t, out);
}

/** The same, for a set of looks of one's own (the game blends the places' looks). */
export function blendLooks(
  looks: Record<TimeName, Look>,
  from: TimeName,
  to: TimeName,
  t: number,
  out: LiveLook,
): LiveLook {
  const a = looks[from];
  const b = looks[to];
  const s = t * t * (3 - 2 * t);
  out.sunDir.copy(dirOf(da, a)).lerp(dirOf(db, b), s).normalize();
  mixColor(out.sun, a.sun, b.sun, s);
  out.sunIntensity = a.sunIntensity + (b.sunIntensity - a.sunIntensity) * s;
  mixColor(out.skyTop, a.skyTop, b.skyTop, s);
  mixColor(out.skyHorizon, a.skyHorizon, b.skyHorizon, s);
  mixColor(out.hemiSky, a.hemiSky, b.hemiSky, s);
  mixColor(out.hemiGround, a.hemiGround, b.hemiGround, s);
  out.hemiIntensity = a.hemiIntensity + (b.hemiIntensity - a.hemiIntensity) * s;
  mixColor(out.fog, a.fog, b.fog, s);
  out.glow = a.glow + (b.glow - a.glow) * s;
  out.disc = a.disc + (b.disc - a.disc) * s;
  mixColor(out.water, a.water, b.water, s);
  mixColor(out.gloom, a.gloom, b.gloom, s);
  out.shafts = a.shafts + (b.shafts - a.shafts) * s;
  out.lowFog = a.lowFog + (b.lowFog - a.lowFog) * s;
  out.night = a.night + (b.night - a.night) * s;
  out.saturation = a.saturation + (b.saturation - a.saturation) * s;
  mixColor(out.tint, a.tint, b.tint, s);
  mixColor(out.lift, a.lift, b.lift, s);
  return out;
}

/** How long a change of time takes, seconds. */
export const TIME_CHANGE = 2;

/** The look of the moment, read by the sky, the land and the water. */
export const live: LiveLook = newLiveLook();
blendLook('day', 'day', 1, live);
