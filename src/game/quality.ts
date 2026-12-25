/**
 * How good the 3D world looks: "Beautiful" (ultra), "Normal" (high), "Fast" (low), or picked
 * by itself from how smooth the first seconds are. The choice is kept, like the language.
 */
export type Quality = 'ultra' | 'high' | 'low';
export type QualityChoice = Quality | 'auto';

export const QUALITIES: readonly Quality[] = ['ultra', 'high', 'low'];

const KEY = 'dinoworld:quality';
const listeners = new Set<() => void>();

const params = () =>
  typeof window === 'undefined'
    ? new URLSearchParams()
    : new URLSearchParams(window.location.search);

/**
 * A choice from the page address wins (tests and links): `?lite` is "Fast", `?hq` "Normal",
 * `?quality=ultra|high|low|auto` any of them.
 */
function fromAddress(): QualityChoice | null {
  const p = params();
  const q = p.get('quality');
  if (q === 'auto' || (q !== null && (QUALITIES as readonly string[]).includes(q))) {
    return q as QualityChoice;
  }
  if (p.has('lite')) return 'low';
  if (p.has('hq')) return 'high';
  return null;
}

function stored(): QualityChoice {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    return raw === 'auto' || (raw !== null && (QUALITIES as readonly string[]).includes(raw))
      ? (raw as QualityChoice)
      : 'auto';
  } catch {
    return 'auto';
  }
}

let choice: QualityChoice = fromAddress() ?? stored();

export const getQualityChoice = (): QualityChoice => choice;

export function setQualityChoice(next: QualityChoice) {
  choice = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Private mode: the choice lasts until the page closes.
  }
  for (const f of listeners) f();
}

export function onQualityChoice(f: () => void): () => void {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

/** Frames per second that move "auto" up or down a step. */
export const FAST_FPS = 55;
export const SLOW_FPS = 24;
/** "Beautiful" needs at least this, or "auto" steps back to "Normal". */
export const ULTRA_MIN_FPS = 40;

/**
 * Where "auto" goes after a measurement: down a step when slow, up to "Beautiful" when it was
 * very smooth on "Normal". Null means stay.
 */
export function autoStep(now: Quality, fps: number): Quality | null {
  if (now === 'ultra' && fps < ULTRA_MIN_FPS) return 'high';
  if (fps < SLOW_FPS) return now === 'ultra' ? 'high' : now === 'high' ? 'low' : null;
  if (fps >= FAST_FPS && now === 'high') return 'ultra';
  return null;
}
