import { Material } from 'three';

import { debugApi } from '@/hooks/debugApi';

/**
 * The speed bench inside the game (`?bench`, dev and test builds only): the page itself walks
 * through the measured scenes, records every frame's time, long tasks and (when the browser
 * allows) a processor profile, and sends the result to the server (`/__bench`, see
 * vite.config.ts), which writes it to notes/bench/. It needs no remote control of the
 * browser, so it also runs in the family's own Windows browser.
 *
 * `?bench=quick` measures less; `&name=chrome-win` names the result file.
 */

type Api = Record<string, unknown>;
const api: Api = debugApi;
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names what the hook returns
const call = <T>(name: string, ...args: unknown[]) =>
  (api[name] as (...a: unknown[]) => T)(...args);

interface P {
  x: number;
  z: number;
}
interface World {
  landmarks: { home: P; dark: P; camps: P[]; farm: P & { rect: { maxZ: number } } };
  height: (x: number, z: number) => number;
  biome: (x: number, z: number) => string;
  chunk: (cx: number, cz: number) => { buildings: (P & { kind: string })[] };
}

export interface FrameStats {
  frames: number;
  seconds: number;
  fps: number;
  mean: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
  over33: number;
  over50: number;
  over100: number;
}

export interface BenchRow {
  scene: string;
  change: string;
  frames: FrameStats;
  cpuMs: number;
  gpuMs: number;
  renders: number;
  calls: number;
  triangles: number;
  programs: number;
  longTasks: { count: number; totalMs: number; maxMs: number };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<number>((r) => requestAnimationFrame(r));

/** Frame time spread (milliseconds between frames). */
export function frameStats(gaps: number[]): FrameStats {
  const s = [...gaps].sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * s.length))] ?? 0;
  const total = gaps.reduce((a, b) => a + b, 0);
  const round = (v: number) => Math.round(v * 100) / 100;
  return {
    frames: gaps.length,
    seconds: round(total / 1000),
    fps: round(gaps.length / (total / 1000 || 1)),
    mean: round(total / (gaps.length || 1)),
    p50: round(at(0.5)),
    p95: round(at(0.95)),
    p99: round(at(0.99)),
    max: round(s[s.length - 1] ?? 0),
    over33: gaps.filter((g) => g > 33.4).length,
    over50: gaps.filter((g) => g > 50).length,
    over100: gaps.filter((g) => g > 100).length,
  };
}

const longTasks: { start: number; ms: number }[] = [];
function watchLongTasks() {
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) longTasks.push({ start: e.startTime, ms: e.duration });
    }).observe({ type: 'longtask', buffered: false });
  } catch {
    // Not every browser reports long tasks.
  }
}

async function record(ms: number) {
  const from = performance.now();
  call('gfxStats');
  const gaps: number[] = [];
  let last = await nextFrame();
  while (last - from < ms) {
    const t = await nextFrame();
    gaps.push(t - last);
    last = t;
  }
  await sleep(150);
  const g = call<{ cpuMs: number; gpuMs: number; rendersPerFrame: number }>('gfxStats');
  const info = call<{ calls: number; triangles: number; programs: number }>('graphicsInfo');
  const lt = longTasks.filter((t) => t.start >= from);
  return {
    frames: frameStats(gaps),
    cpuMs: Math.round(g.cpuMs * 100) / 100,
    gpuMs: Math.round(g.gpuMs * 100) / 100,
    renders: Math.round(g.rendersPerFrame * 10) / 10,
    calls: info.calls,
    triangles: info.triangles,
    programs: info.programs,
    longTasks: {
      count: lt.length,
      totalMs: Math.round(lt.reduce((a, t) => a + t.ms, 0)),
      maxMs: Math.round(Math.max(0, ...lt.map((t) => t.ms))),
    },
  };
}

async function chunksReady() {
  const until = performance.now() + 90_000;
  while (!call<boolean>('chunksReady') && performance.now() < until) await sleep(100);
}

const hold = (input: object | null) => call('hold', input);
async function teleport(x: number, z: number, angle = 0) {
  hold(null);
  call('teleport', x, z, angle);
  await sleep(300);
  await chunksReady();
  await sleep(1500);
}

function findBiome(w: World, want: string): P | null {
  for (let r = 60; r < 1500; r += 20) {
    for (let a = 0; a < 6.28; a += 0.2) {
      const p = { x: Math.sin(a) * r, z: Math.cos(a) * r };
      const h = w.height(p.x, p.z);
      const back = w.height(p.x - 14, p.z - 14);
      const gentle = Math.abs(back - h) < 3 && Math.abs(w.height(p.x - 20, p.z - 20) - back) < 3;
      if (gentle && w.biome(p.x, p.z) === want && h > 1) return p;
    }
  }
  return null;
}

function findRuin(w: World): P | null {
  for (let r = 0; r < 12; r++) {
    for (let cx = -r; cx <= r; cx++) {
      for (let cz = -r; cz <= r; cz++) {
        if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
        const b = w.chunk(cx, cz).buildings.find((x) => x.kind === 'house');
        if (b) return b;
      }
    }
  }
  return null;
}

interface Scene {
  name: string;
  go: () => Promise<void>;
}

function scenes(w: World): Scene[] {
  const lm = w.landmarks;
  const list: Scene[] = [{ name: 'start', go: () => teleport(lm.home.x, lm.home.z - 4) }];
  const forest = findBiome(w, 'forest');
  const jungle = findBiome(w, 'jungle');
  const ruin = findRuin(w);
  const camp = lm.camps[0];
  if (forest) list.push({ name: 'forest', go: () => teleport(forest.x - 14, forest.z - 14, 0.8) });
  if (jungle) list.push({ name: 'jungle', go: () => teleport(jungle.x - 14, jungle.z - 14, 0.8) });
  if (ruin) list.push({ name: 'ruins', go: () => teleport(ruin.x, ruin.z - 14) });
  if (camp) list.push({ name: 'poachers camp', go: () => teleport(camp.x, camp.z - 14) });
  list.push({ name: 'Dark Town', go: () => teleport(lm.dark.x, lm.dark.z - 30) });
  list.push({
    name: 'flight circling',
    go: async () => {
      await mount(w);
      hold({ forward: 1, turn: 1 });
      await sleep(8000);
      await chunksReady();
      await sleep(1500);
    },
  });
  list.push({
    name: 'farm at night',
    go: async () => {
      hold(null);
      await sleep(5000);
      call('skipTime', 13 * 25);
      await teleport(lm.farm.x, lm.farm.z - 10);
    },
  });
  return list;
}

/** On the quetzalcoatlus by the farm, in the rain (as on the parent's F1 picture). */
async function mount(w: World) {
  const lm = w.landmarks;
  await teleport(lm.farm.x, lm.farm.rect.maxZ + 14, Math.PI);
  api.forceWeather = { kind: 'rain', strength: 1, rainbow: 0 };
  const st = call<{ riding: number | null; dinos: { id: number; species: string }[] }>('state');
  const id = st.dinos.find((d) => d.species === 'quetzal')?.id;
  if (st.riding === null) call('dispatch', { type: 'ride', id });
  await sleep(1500);
}

function prepare() {
  const farm = call<{ farm: object }>('state').farm;
  call('give', { coins: 999, planks: 999, metal: 999, farm: { ...farm, stars: 2 } });
  call('dispatch', { type: 'build', kind: 'penMeat', i: 2, j: 2, rot: 0 });
  call('dispatch', { type: 'caught', species: 'quetzal', color: 'normal', baby: false });
}

/**
 * How often three works out which shader a material needs (it does when something about the
 * material or the thing drawn with it changed since the last draw): per material, a second.
 */
function countProgramChecks() {
  const proto = Material.prototype as Material & { customProgramCacheKey: () => string };
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its material below
  const original = proto.customProgramCacheKey;
  const counts = new Map<string, number>();
  const t0 = performance.now();
  proto.customProgramCacheKey = function (this: Material) {
    const c = (this as Material & { color?: { getHexString: () => string } }).color;
    const key = `${this.type} "${this.name}" side ${String(this.side)} #${c?.getHexString() ?? '-'}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return original.call(this);
  };
  return {
    stop: () => {
      proto.customProgramCacheKey = original;
      const secs = (performance.now() - t0) / 1000;
      return [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([m, n]) => `${String(Math.round(n / secs))}/s ${m}`);
    },
  };
}

const SWITCHES: { name: string; gfx: object }[] = [
  { name: 'no bloom', gfx: { bloom: false } },
  { name: 'no post effects', gfx: { effects: false } },
  { name: 'msaa 0', gfx: { msaa: 0 } },
  { name: 'no shadows', gfx: { shadows: false } },
  { name: 'view 150 m', gfx: { view: 150 } },
  { name: 'hide trees and rocks', gfx: { hide: ['trees'] } },
  { name: 'dpr 1', gfx: { dpr: 1 } },
];

/** `bench=parts`: what each part of the new world costs (by its gfx-* group), shadows, bloom. */
const PARTS: { name: string; gfx: object }[] = [
  { name: 'hide trees and plants', gfx: { hide: ['trees'] } },
  { name: 'hide ground', gfx: { hide: ['ground'] } },
  { name: 'hide water', gfx: { hide: ['water'] } },
  { name: 'hide near (chunks)', gfx: { hide: ['near'] } },
  { name: 'hide places', gfx: { hide: ['places'] } },
  { name: 'hide dinos', gfx: { hide: ['dinos'] } },
  { name: 'hide air', gfx: { hide: ['air'] } },
  { name: 'hide wildlife', gfx: { hide: ['wildlife'] } },
  { name: 'no shadows', gfx: { shadows: false } },
  { name: 'no bloom', gfx: { bloom: false } },
  { name: 'view 150 m', gfx: { view: 150 } },
];

interface Profile {
  frames: { name: string; resourceId?: number; line?: number }[];
  resources: string[];
  samples: { stackId?: number; timestamp: number }[];
  stacks: { frameId: number; parentId?: number }[];
}
type ProfilerCtor = new (o: { sampleInterval: number; maxBufferSize: number }) => {
  stop: () => Promise<Profile>;
};

const frameKey = (p: Profile, frameId: number) => {
  const f = p.frames[frameId];
  if (!f) return '?';
  const file = f.resourceId === undefined ? '' : (p.resources[f.resourceId] ?? '');
  return `${f.name || '(anonymous)'} ${file.split('/').pop()?.split('?')[0] ?? ''}:${f.line ?? 0}`;
};

const top = (m: Map<string, number>, n: number, of: number) =>
  [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([fn, c]) => ({ fn, pct: Math.round((c / (of || 1)) * 1000) / 10 }));

/**
 * From the JS Self-Profiling API: self time per function (top 25), and inside the long
 * tasks (the hitches) the time per function with everything it calls (top 40), so the cause of
 * a hitch shows by its own name.
 */
function summarize(p: Profile, from: number) {
  const self = new Map<string, number>();
  const spikes = new Map<string, number>();
  const windows = longTasks.filter((t) => t.start >= from);
  let n = 0;
  let inSpikes = 0;
  for (const s of p.samples) {
    n++;
    const st = s.stackId === undefined ? undefined : p.stacks[s.stackId];
    const key = st ? frameKey(p, st.frameId) : '(idle / not JS)';
    self.set(key, (self.get(key) ?? 0) + 1);
    if (!st || !windows.some((w) => s.timestamp >= w.start && s.timestamp <= w.start + w.ms)) {
      continue;
    }
    inSpikes++;
    const seen = new Set<string>();
    for (let id: number | undefined = s.stackId; id !== undefined; id = p.stacks[id]?.parentId) {
      const k = frameKey(p, p.stacks[id]?.frameId ?? -1);
      if (seen.has(k)) continue;
      seen.add(k);
      spikes.set(k, (spikes.get(k) ?? 0) + 1);
    }
  }
  return {
    self: top(self, 25, n),
    spikeMs: inSpikes,
    spikes: top(spikes, 40, inSpikes),
  };
}

async function profiled<T>(run: () => Promise<T>) {
  const Ctor = (window as unknown as { Profiler?: ProfilerCtor }).Profiler;
  if (!Ctor) return { result: await run(), profile: null };
  let prof: InstanceType<ProfilerCtor> | null = null;
  try {
    prof = new Ctor({ sampleInterval: 1, maxBufferSize: 200_000 });
  } catch {
    prof = null;
  }
  const from = performance.now();
  const result = await run();
  const profile = prof ? summarize(await prof.stop(), from) : null;
  return { result, profile };
}

function gpuName() {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2');
  if (!gl) return { renderer: 'no webgl2', vendor: '' };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
    vendor: String(gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR)),
  };
}

function overlay() {
  const el = document.createElement('div');
  el.dataset.bench = '1';
  el.style.cssText =
    'position:fixed;left:8px;bottom:8px;z-index:99999;background:#000c;color:#fff;font:14px monospace;padding:6px 10px;border-radius:6px;pointer-events:none';
  document.body.appendChild(el);
  return (text: string) => {
    el.textContent = `⏱ bench: ${text}`;
  };
}

/**
 * `&nofeel`: no weather on the "glass" (raindrops, frost); `&nohud`: nothing over the 3D
 * picture at all. To see what the page's own layers cost the browser.
 */
function hideLayers() {
  const p = new URLSearchParams(location.search);
  if (p.has('nofeel')) {
    const st = document.createElement('style');
    st.textContent = '.screen-feel{display:none!important}';
    document.head.appendChild(st);
  }
  if (!p.has('nohud')) return;
  const hide = () => {
    let el: Element | null = document.querySelector('.world-canvas canvas');
    while (el && el !== document.body) {
      for (const sib of Array.from(el.parentElement?.children ?? [])) {
        if (sib !== el && !(sib as HTMLElement).dataset.bench) {
          (sib as HTMLElement).style.display = 'none';
        }
      }
      el = el.parentElement;
    }
  };
  hide();
  setInterval(hide, 500);
}

export async function runBench(mode: string, name: string) {
  const say = overlay();
  watchLongTasks();
  say('waiting for the world');
  while (typeof api.sim !== 'function' || typeof api.chunksReady !== 'function') await sleep(200);
  api.noShows = true;
  await chunksReady();
  hideLayers();
  const parts = mode === 'parts';
  const quick = mode === 'quick' || mode === 'diag' || parts;
  const diag = mode === 'diag' || parts;
  const w = api.world as World;
  prepare();
  await sleep(2000);
  const rows: BenchRow[] = [];
  const recMs = quick ? 2000 : 4000;

  const all = scenes(w);
  const split = parts
    ? ['start', 'forest', 'poachers camp', 'Dark Town']
    : ['start', 'Dark Town', 'flight circling'];
  const list = diag
    ? all.filter((s) => split.includes(s.name) || (!parts && s.name === 'flight circling'))
    : all;
  for (const s of list) {
    say(s.name);
    await s.go();
    rows.push({ scene: s.name, change: 'as it is', ...(await record(recMs)) });
    if ((quick && !parts) || s.name === 'farm at night') continue;
    if (!split.includes(s.name)) continue;
    for (const sw of parts ? PARTS : SWITCHES) {
      say(`${s.name}: ${sw.name}`);
      call('setGfx', sw.gfx);
      await sleep(1500);
      rows.push({ scene: s.name, change: sw.name, ...(await record(2500)) });
    }
    call('setGfx', {});
    await sleep(1000);
  }

  // Standing still (a profile of an ordinary frame).
  say('profile: standing at the start');
  await teleport(w.landmarks.home.x, w.landmarks.home.z - 4);
  const checks = countProgramChecks();
  const standing = await profiled(() => record(4000));
  const programChecks = checks.stop();

  // A straight flight over new places: hitches when new chunks and shaders come.
  say('flying straight over new places');
  call('skipTime', 11 * 25);
  await mount(w);
  hold({ forward: 1 });
  const shadersBefore = new Set(call<string[]>('programNames'));
  const flight = await profiled(() => record(diag ? 10_000 : quick ? 15_000 : 40_000));
  const allShaders = call<string[]>('programNames');
  const newShaders = allShaders.filter((n) => !shadersBefore.has(n));
  const newIds = newShaders.map((n) => Number(/#(\d+)/.exec(n)?.[1] ?? -1));
  newShaders.push(...call<string[]>('shaderUsers', newIds).map((u) => `(used by) ${u}`));
  // The shadow shaders made before, to compare with a new one.
  if (newShaders.some((n) => n.includes(' depth,'))) {
    newShaders.push(
      ...allShaders
        .filter((n) => n.includes(' depth,') && shadersBefore.has(n))
        .map((n) => `(had) ${n}`),
    );
  }
  hold(null);
  // Walking (running) over new places.
  say('running over new places');
  // Climb down (R toggles riding off).
  if (call<{ riding: number | null }>('state').riding !== null) call('dispatch', { type: 'ride' });
  delete api.forceWeather;
  await teleport(w.landmarks.home.x + 300, w.landmarks.home.z + 300, 0.6);
  hold({ forward: 1, run: true });
  const run = await record(diag ? 6000 : quick ? 10_000 : 25_000);
  hold(null);

  const result = {
    name,
    when: new Date().toISOString(),
    userAgent: navigator.userAgent,
    gpu: gpuName(),
    gpuTimer: call<boolean>('gfxTimer'),
    screen: {
      css: `${innerWidth}x${innerHeight}`,
      dpr: devicePixelRatio,
      canvas: (() => {
        const c = document.querySelector<HTMLCanvasElement>('.world-canvas canvas');
        return c ? `${c.width}x${c.height}` : '';
      })(),
    },
    quality: call<string>('quality'),
    url: location.search,
    rows,
    standing: { ...standing.result, profile: standing.profile, programChecks },
    flight: { ...flight.result, profile: flight.profile, newShaders },
    run,
  };
  say('sending');
  const res = await fetch(`${import.meta.env.BASE_URL}__bench`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(result),
  }).catch(() => null);
  api.benchResult = result;
  const next = nextInChain();
  if (next) {
    say(`saved; next: ${next}`);
    await sleep(1500);
    location.href = next;
    return;
  }
  say(res?.ok ? 'done ✔ (saved)' : 'done (could not save: see console)');
}

/**
 * `&chain=u,u-pdb,l-nt`: after this run, open the game again with the next setup (u ultra,
 * h high, l low; pdb: no preserveDrawingBuffer; nt: no graphics card timers; nofeel, nohud: see
 * hideLayers), each saved under
 * its own name. `&base=` is the name before the setup.
 */
function nextInChain(): string | null {
  const p = new URLSearchParams(location.search);
  const chain = (p.get('chain') ?? '').split(',').filter(Boolean);
  const [id, ...rest] = chain;
  if (!id) return null;
  const parts = id.split('-');
  const level = { u: 'ultra', h: 'high', l: 'low' }[parts[0] ?? 'u'] ?? 'ultra';
  const q = new URLSearchParams({
    quality: level,
    seed: p.get('seed') ?? '7919',
    bench: p.get('bench') ?? '',
    base: p.get('base') ?? 'bench',
    name: `${p.get('base') ?? 'bench'}-${id}`,
    chain: rest.join(','),
  });
  q.set('nocheck', '');
  if (parts.includes('pdb')) q.set('pdb', '0');
  if (parts.includes('nt')) q.set('notimer', '');
  if (parts.includes('nofeel')) q.set('nofeel', '');
  if (parts.includes('nohud')) q.set('nohud', '');
  return `${location.pathname}?${q.toString()}`;
}
