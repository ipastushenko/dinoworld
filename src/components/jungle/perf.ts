/**
 * Frame times of the jungle scene: a rolling window for the on-screen counter (average and worst
 * over 2 s) and a recording for the tests (average, p95, worst, draw calls, triangles). Arrays
 * are made once; nothing is allocated per frame.
 */
const WINDOW = 240;
const RECORD = 8192;

const windowMs = new Float32Array(WINDOW);
const windowAt = new Float64Array(WINDOW);
let windowHead = 0;

const recordMs = new Float32Array(RECORD);
let recordCount = 0;
let recording = false;
let callsSum = 0;
let callsMax = 0;
let trisSum = 0;
let trisMax = 0;

export const counter = { calls: 0, triangles: 0, programs: 0 };

/** One frame: its length in ms, and the draw calls and triangles of the last render. */
export function frame(ms: number, now: number, calls: number, triangles: number): void {
  windowMs[windowHead] = ms;
  windowAt[windowHead] = now;
  windowHead = (windowHead + 1) % WINDOW;
  counter.calls = calls;
  counter.triangles = triangles;
  if (recording && recordCount < RECORD) {
    recordMs[recordCount++] = ms;
    callsSum += calls;
    trisSum += triangles;
    callsMax = Math.max(callsMax, calls);
    trisMax = Math.max(trisMax, triangles);
  }
}

/** Average and worst frame over the last two seconds. */
export function recent(now: number): { avg: number; worst: number; fps: number } {
  let sum = 0;
  let n = 0;
  let worst = 0;
  for (let i = 0; i < WINDOW; i++) {
    const at = windowAt[i] ?? 0;
    if (now - at > 2000) continue;
    const ms = windowMs[i] ?? 0;
    sum += ms;
    worst = Math.max(worst, ms);
    n++;
  }
  const avg = n ? sum / n : 0;
  return { avg, worst, fps: avg ? 1000 / avg : 0 };
}

export function startRecording(): void {
  recordCount = 0;
  callsSum = 0;
  callsMax = 0;
  trisSum = 0;
  trisMax = 0;
  recording = true;
}

export interface Recorded {
  frames: number;
  avg: number;
  p95: number;
  max: number;
  fps: number;
  calls: number;
  callsMax: number;
  triangles: number;
  trianglesMax: number;
}

export function stopRecording(): Recorded {
  recording = false;
  const n = recordCount;
  const sorted = Array.from(recordMs.subarray(0, n)).sort((a, b) => a - b);
  const sum = sorted.reduce((s, v) => s + v, 0);
  const avg = n ? sum / n : 0;
  return {
    frames: n,
    avg,
    p95: sorted[Math.floor(n * 0.95)] ?? 0,
    max: sorted[n - 1] ?? 0,
    fps: avg ? 1000 / avg : 0,
    calls: n ? callsSum / n : 0,
    callsMax,
    triangles: n ? trisSum / n : 0,
    trianglesMax: trisMax,
  };
}
