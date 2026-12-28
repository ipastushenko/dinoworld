import { Color, Vector3 } from 'three';

/** Day, sunset and night: the light, the sky and the air of the jungle. */
export type TimeName = 'day' | 'sunset' | 'night';
export const TIMES: readonly TimeName[] = ['day', 'sunset', 'night'];

interface Look {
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
}

const LOOKS: Record<TimeName, Look> = {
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
  },
  night: {
    elevation: 0.75,
    azimuth: -1.2,
    sun: '#a9c4ff',
    sunIntensity: 0.55,
    skyTop: '#060b1f',
    skyHorizon: '#1f3155',
    hemiSky: '#3c5590',
    hemiGround: '#1a2224',
    hemiIntensity: 0.55,
    fog: '#1b2840',
    glow: 0.25,
    disc: 0.6,
    water: '#14253f',
  },
};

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
  const a = LOOKS[from];
  const b = LOOKS[to];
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
  return out;
}

/** How long a change of time takes, seconds. */
export const TIME_CHANGE = 2;

/** The look of the moment, read by the sky, the land and the water. */
export const live: LiveLook = newLiveLook();
blendLook('day', 'day', 1, live);
