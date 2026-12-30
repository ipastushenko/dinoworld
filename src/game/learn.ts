/**
 * Which buttons the player already knows: after an action is done a few times its hint leaves
 * the help line at the bottom. Kept in localStorage, like the language.
 */
export type LearnAction =
  'walk' | 'run' | 'dart' | 'cloud' | 'net' | 'action' | 'build' | 'ride' | 'camera' | 'look';

/** The help line's parts, in the order the texts list them. */
export const KEY_HINTS: readonly LearnAction[] = [
  'walk',
  'run',
  'dart',
  'cloud',
  'net',
  'action',
  'build',
  'ride',
  'camera',
  'look',
];
export const PAD_HINTS: readonly LearnAction[] = [
  'walk',
  'run',
  'dart',
  'action',
  'cloud',
  'net',
  'ride',
  'build',
  'camera',
  'look',
];

/** Done this many times, the hint goes. */
export const LEARNED_AFTER = 3;

const KEY = 'dinoworld:learned';

export type Learned = Partial<Record<LearnAction, number>>;

let learned: Learned = read();
const listeners = new Set<() => void>();

function read(): Learned {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    const value: unknown = raw ? JSON.parse(raw) : {};
    return typeof value === 'object' && value !== null ? value : {};
  } catch {
    return {};
  }
}

export const getLearned = (): Learned => learned;

export const knows = (done: Learned, action: LearnAction): boolean =>
  (done[action] ?? 0) >= LEARNED_AFTER;

/** One more time the player did this. */
export function noteAction(action: LearnAction) {
  const n = learned[action] ?? 0;
  if (n >= LEARNED_AFTER) return;
  learned = { ...learned, [action]: n + 1 };
  try {
    localStorage.setItem(KEY, JSON.stringify(learned));
  } catch {
    // Private mode: the hints just stay.
  }
  for (const f of listeners) f();
}

/** Forget everything (a new game, and tests). */
export function forgetLearned() {
  learned = {};
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to remove.
  }
  for (const f of listeners) f();
}

export function onLearned(f: () => void): () => void {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

/** Keyboard keys that count as an action (the help line names them). */
export const KEY_ACTION: Readonly<Record<string, LearnAction>> = {
  KeyW: 'walk',
  KeyA: 'walk',
  KeyS: 'walk',
  KeyD: 'walk',
  ArrowUp: 'walk',
  ArrowDown: 'walk',
  ArrowLeft: 'walk',
  ArrowRight: 'walk',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  Space: 'dart',
  KeyF: 'cloud',
  KeyT: 'net',
  KeyE: 'action',
  KeyB: 'build',
  KeyR: 'ride',
  KeyV: 'camera',
};

interface PadFrame {
  move: { forward: number; turn: number; run: boolean };
  presses: { interact: boolean; fire: boolean; cloud: boolean; trap: boolean };
  commands: readonly { type: string }[];
}

/** What a gamepad frame teaches: a walk or a run counts when it starts, presses at once. */
export function padActions(before: PadFrame['move'], now: PadFrame): LearnAction[] {
  const out: LearnAction[] = [];
  const moving = (m: PadFrame['move']) => m.forward !== 0 || m.turn !== 0;
  if (moving(now.move) && !moving(before)) out.push('walk');
  if (now.move.run && !before.run) out.push('run');
  if (now.presses.fire) out.push('dart');
  if (now.presses.cloud) out.push('cloud');
  if (now.presses.trap) out.push('net');
  if (now.presses.interact) out.push('action');
  for (const c of now.commands) {
    if (c.type === 'build') out.push('build');
    else if (c.type === 'ride') out.push('ride');
    else if (c.type === 'camera') out.push('camera');
  }
  return out;
}

/**
 * The help line without the buttons the player already knows; when any are gone, a last part
 * says how to see them all again.
 */
export function helpLine(full: string, more: string, pad: boolean, learned: Learned, all: boolean) {
  if (all) return full;
  const order = pad ? PAD_HINTS : KEY_HINTS;
  const parts = full.split(' · ');
  const first = parts[0] ?? '';
  if (pad && first.startsWith('🎮 ')) parts[0] = first.slice(3);
  const kept = parts.filter((_, i) => {
    const action = order[i];
    return action === undefined || !knows(learned, action);
  });
  if (kept.length === parts.length) return full;
  const line = [...kept, more.replace(/^🎮 /, '')].join(' · ');
  return pad ? `🎮 ${line}` : line;
}

/** The groups of the "Buttons" window (H). */
export type HelpGroup = 'move' | 'hunt' | 'do' | 'more';
export const HELP_GROUPS: readonly HelpGroup[] = ['move', 'hunt', 'do', 'more'];

const GROUP_OF: Record<LearnAction, HelpGroup> = {
  walk: 'move',
  run: 'move',
  ride: 'move',
  camera: 'move',
  look: 'move',
  dart: 'hunt',
  cloud: 'hunt',
  net: 'hunt',
  action: 'do',
  build: 'do',
};

/**
 * The hints of the help line sorted into the window's groups: walking, catching, doing, and
 * the rest (photos, map, journal and `extra` like the lens and the graphics).
 */
export function helpGroups(
  full: string,
  pad: boolean,
  extra: readonly string[] = [],
): { group: HelpGroup; items: string[] }[] {
  const order = pad ? PAD_HINTS : KEY_HINTS;
  const parts = full.split(' · ');
  const first = parts[0] ?? '';
  if (first.startsWith('🎮 ')) parts[0] = first.slice(3);
  const items = new Map<HelpGroup, string[]>(HELP_GROUPS.map((g) => [g, []]));
  parts.forEach((part, i) => {
    const action = order[i];
    items.get(action ? GROUP_OF[action] : 'more')?.push(part);
  });
  items.get('more')?.push(...extra);
  return HELP_GROUPS.map((group) => ({ group, items: items.get(group) ?? [] })).filter(
    (g) => g.items.length > 0,
  );
}
