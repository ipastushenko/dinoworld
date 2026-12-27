/**
 * How the 3D world is drawn right now (frames per second, frame time, what is on screen), for
 * the F1 panel. The world publishes twice a second; the panel listens. Whether the panel is
 * shown is kept, like the language.
 */
import type { Quality } from '@/game/quality';

/** "Auto": waiting to measure (seconds left), or what the measurement found. */
export type AutoMeasure =
  { kind: 'wait'; left: number } | { kind: 'done'; fps: number; to: Quality | null };

export interface GraphicsStats {
  fps: number;
  /** Milliseconds per frame over the last second: on average and the slowest one. */
  frameAvg: number;
  frameWorst: number;
  /** The level the world uses this minute. */
  level: Quality;
  /** The player left the choice to the game ("🤖 auto"). */
  auto: boolean;
  measure: AutoMeasure | null;
  triangles: number;
  calls: number;
  geometries: number;
  textures: number;
  /** Shader programs built so far (a new one costs a hitch). */
  programs: number;
  /** Memory of the page in megabytes, when the browser tells it. */
  heapMb: number | null;
  chunks: { loaded: number; wanted: number };
  /** Frames per second over the last half minute, oldest first. */
  history: number[];
  /** How many pixels the world is drawn in. */
  draw: { w: number; h: number };
}

/** How many readings the little chart keeps: two a second for 30 seconds. */
export const HISTORY_LENGTH = 60;

export const EMPTY_STATS: GraphicsStats = {
  fps: 0,
  frameAvg: 0,
  frameWorst: 0,
  level: 'high',
  auto: true,
  measure: null,
  triangles: 0,
  calls: 0,
  geometries: 0,
  textures: 0,
  programs: 0,
  heapMb: null,
  chunks: { loaded: 0, wanted: 0 },
  history: [],
  draw: { w: 0, h: 0 },
};

let stats: GraphicsStats = EMPTY_STATS;
const statListeners = new Set<() => void>();

export const getStats = (): GraphicsStats => stats;

/** New numbers from the world; a new fps reading also goes into the chart. */
export function publishStats(next: Partial<GraphicsStats>) {
  const history =
    next.fps === undefined ? stats.history : pushReading(stats.history, Math.round(next.fps));
  stats = { ...stats, ...next, history };
  for (const f of statListeners) f();
}

export function pushReading(history: readonly number[], fps: number): number[] {
  const out = [...history, fps];
  return out.length > HISTORY_LENGTH ? out.slice(out.length - HISTORY_LENGTH) : out;
}

export function onStats(f: () => void): () => void {
  statListeners.add(f);
  return () => {
    statListeners.delete(f);
  };
}

/** Back to nothing measured (a test, or a new world). */
export function resetStats() {
  stats = EMPTY_STATS;
  for (const f of statListeners) f();
}

/** The world's chunks this frame (set every frame, read by the panel twice a second). */
const chunkCount = { loaded: 0, wanted: 0 };

export function noteChunks(loaded: number, wanted: number) {
  chunkCount.loaded = loaded;
  chunkCount.wanted = wanted;
}

export const getChunks = () => ({ ...chunkCount });

export type FpsTone = 'good' | 'ok' | 'bad';
export const GOOD_FPS = 50;
export const BAD_FPS = 24;

/** Green from 50 frames a second, yellow from 24, red below. */
export const fpsTone = (fps: number): FpsTone =>
  fps >= GOOD_FPS ? 'good' : fps >= BAD_FPS ? 'ok' : 'bad';

const KEY = 'dinoworld:graphicsInfo';
const shownListeners = new Set<() => void>();

function readShown(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

let shown = readShown();

export const getInfoShown = (): boolean => shown;

/** F1: show or hide the panel. */
export function toggleInfo() {
  shown = !shown;
  try {
    localStorage.setItem(KEY, shown ? '1' : '0');
  } catch {
    // Private mode: the choice lasts until the page closes.
  }
  for (const f of shownListeners) f();
}

export function onInfoShown(f: () => void): () => void {
  shownListeners.add(f);
  return () => {
    shownListeners.delete(f);
  };
}
