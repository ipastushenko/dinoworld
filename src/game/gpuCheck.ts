/**
 * Is the graphics card really drawing the game? Two signs:
 * - the browser's WebGL names a software renderer (no graphics card at all, or it is switched
 *   off), or a graphics chip built into the processor;
 * - the frames come exactly every 33 ms although each frame is quick to make: the browser
 *   puts the page together on the processor (this happens after its graphics process crashed,
 *   until the browser is closed completely).
 * The game then starts "auto" on "Fast", offers "Fast" to whoever picked a level by hand, and
 * tells how to fix a browser that lost its graphics card. The F1 panel shows the card's name.
 */

/** none: drawn by the processor; integrated: a chip in the processor; discrete: a card. */
export type GpuKind = 'none' | 'integrated' | 'discrete' | 'unknown';

const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software|mesa offscreen/i;
const INTEGRATED =
  /intel|(radeon\(tm\)|radeon) graphics|radeon vega|apple|mali|adreno|powervr|iris|uhd graphics/i;
const DISCRETE = /nvidia|geforce|quadro|rtx|gtx|radeon rx|radeon pro|arc a\d/i;

/** What kind of graphics the browser's renderer name stands for. */
export function gpuKindFromRenderer(name: string): GpuKind {
  if (!name) return 'unknown';
  if (SOFTWARE.test(name)) return 'none';
  // "Intel Arc A770" is a card; "Intel UHD Graphics" is a chip.
  if (DISCRETE.test(name)) return 'discrete';
  if (INTEGRATED.test(name)) return 'integrated';
  return 'unknown';
}

/**
 * A tidy name for the F1 panel:
 * "ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 (0x00002786) Direct3D11 vs_5_0 ps_5_0, D3D11)"
 * becomes "NVIDIA GeForce RTX 4070".
 */
export function shortGpuName(name: string): string {
  if (!name.startsWith('ANGLE (')) return name.trim();
  const inner = name.slice('ANGLE ('.length, name.endsWith(')') ? -1 : undefined);
  const comma = inner.indexOf(', ');
  let rest = comma >= 0 ? inner.slice(comma + 2) : inner;
  for (const cut of [' (0x', ' Direct3D', ' OpenGL', ', ']) {
    const at = rest.indexOf(cut);
    if (at > 0) rest = rest.slice(0, at);
  }
  return rest.trim();
}

/** The renderer name of a throwaway WebGL canvas (empty when the browser does not tell). */
export function readRendererName(): string {
  if (typeof document === 'undefined') return '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}

/** The 30-frames step: a frame every two screen refreshes of 60 Hz. */
const CAPPED_GAP = 1000 / 30;
const CAPPED_SLACK = 1.6;
/** Share of frames that must sit on that step. */
const CAPPED_SHARE = 0.75;
/** A frame quicker than this to make could have been shown sooner. */
const QUICK_WORK_MS = 8;

const median = (xs: readonly number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
};

/**
 * The browser shows frames only every 33 ms though they take little to make: it puts the page
 * together without the graphics card. `gaps`: time between frames; `work`: time to make each.
 */
export function looksCapped(gaps: readonly number[], work: readonly number[]): boolean {
  if (gaps.length < 60) return false;
  const onStep = gaps.filter((g) => Math.abs(g - CAPPED_GAP) <= CAPPED_SLACK).length;
  return onStep / gaps.length >= CAPPED_SHARE && median(work) < QUICK_WORK_MS;
}

export interface GpuState {
  renderer: string;
  kind: GpuKind;
  /** The browser draws without the graphics card although it has one (see looksCapped). */
  capped: boolean;
  /** A test pretends the browser lost its card: the frames are not checked. */
  fakeCapped: boolean;
  /** The frames were checked (a few seconds after the world appeared). */
  checked: boolean;
}

let state: GpuState = {
  renderer: '',
  kind: 'unknown',
  capped: false,
  fakeCapped: false,
  checked: false,
};
const listeners = new Set<() => void>();

export const getGpuState = (): GpuState => state;

export function setGpuState(next: Partial<GpuState>) {
  state = { ...state, ...next };
  for (const f of listeners) f();
}

export function onGpuState(f: () => void): () => void {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

/**
 * The browser lost its graphics card: frames capped at 30 though a real card (not a chip in
 * the processor, which may just be slow) makes them quickly.
 */
export const browserLostGpu = (s: GpuState) => s.capped && s.kind === 'discrete';

/** The graphics card is not drawing the game: no card, or the browser lost it. */
export const gpuNotWorking = (s: GpuState) => s.kind === 'none' || browserLostGpu(s);

/** Where "auto" starts: "Fast" when the graphics card is not drawing, "Normal" otherwise. */
export const autoStart = (s: GpuState): 'low' | 'high' => (gpuNotWorking(s) ? 'low' : 'high');

/**
 * Tests pretend another computer with `?gpu=none` (no graphics card) or `?gpu=capped` (the
 * browser lost it); only in dev and test builds.
 */
function fakeFromAddress(): Partial<GpuState> | null {
  if (!(import.meta.env.DEV || import.meta.env.VITE_DEBUG_API) || typeof window === 'undefined') {
    return null;
  }
  const g = new URLSearchParams(window.location.search).get('gpu');
  if (g === 'none') return { kind: 'none' };
  if (g === 'capped') return { kind: 'discrete', capped: true };
  return null;
}

let started = false;

/** Reads the graphics card's name once, before the world is drawn (so "auto" starts right). */
export function startGpuCheck(): GpuState {
  if (started) return state;
  started = true;
  const renderer = readRendererName();
  const fake = fakeFromAddress();
  setGpuState({
    renderer,
    kind: gpuKindFromRenderer(renderer),
    ...fake,
    fakeCapped: !!fake?.capped,
  });
  return state;
}

/** How long the early check watches a tiny drawing canvas while the game starts. */
const EARLY_MS = 2500;

/**
 * The early check, on the start screen: a tiny canvas (4×4, almost see-through) is drawn every
 * frame for a couple of seconds. When the browser shows those frames only every 33 ms, it has
 * lost its graphics card, and the note and "Fast" come at once instead of a few seconds into the
 * world. When it finds nothing, the check in the world (GpuWatch) still runs.
 */
export function startEarlyFrameCheck(): void {
  if (typeof document === 'undefined' || typeof requestAnimationFrame === 'undefined') return;
  startGpuCheck();
  if (state.checked || state.fakeCapped || state.kind === 'none') return;
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 4;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'position:fixed;left:0;top:0;width:4px;height:4px;opacity:0.01;pointer-events:none;z-index:-1';
  const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
  if (!gl) return;
  document.body.appendChild(canvas);
  const gaps: number[] = [];
  const work: number[] = [];
  let last = 0;
  const t0 = performance.now();
  const tick = (now: number) => {
    const begin = performance.now();
    gl.clearColor(Math.random(), 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    work.push(performance.now() - begin);
    if (last > 0) gaps.push(now - last);
    last = now;
    if (now - t0 < EARLY_MS) {
      requestAnimationFrame(tick);
      return;
    }
    canvas.remove();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    // Found capped: done. Not found: the world checks again with the real frames.
    if (!state.checked && looksCapped(gaps, work)) setGpuState({ capped: true, checked: true });
  };
  requestAnimationFrame(tick);
}
