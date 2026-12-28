import type { SimInput } from '@/game/world3d/sim';

/** Buttons of the "standard" gamepad layout (Xbox names; PlayStation: A=✕, B=○, X=□, Y=△). */
export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
  /** Pressing the left or right stick down. */
  L3: 10,
  R3: 11,
} as const;

/** LT + right stick up and down: the camera comes nearer or goes farther, this much a second. */
export const PAD_ZOOM_SPEED = 1.2;

/** Right stick at full tilt turns the view this much a second (radians). */
export const PAD_LOOK_SPEED = 2.4;

export const DEAD_ZONE = 0.25;
/** Holding a direction in a menu moves the focus again after this long, then faster. */
export const NAV_FIRST_REPEAT = 0.4;
export const NAV_REPEAT = 0.18;

/** What the game needs from a gamepad (the browser's Gamepad has more). */
export interface PadLike {
  buttons: readonly { pressed: boolean; value: number }[];
  axes: readonly number[];
}

export type Direction = 'up' | 'down' | 'left' | 'right';

/** One-off things the page does (not the walking simulation). */
export type PadCommand =
  | { type: 'build' }
  | { type: 'closeBuild' }
  | { type: 'ride' }
  | { type: 'rotate' }
  | { type: 'remove' }
  | { type: 'move' }
  | { type: 'flip'; step: 1 | -1 }
  | { type: 'group'; step: 1 | -1 }
  | { type: 'focus'; direction: Direction }
  | { type: 'click' }
  | { type: 'back' }
  | { type: 'bag' }
  /** Bumpers in a window with tabs (the journal). */
  | { type: 'tab'; step: 1 | -1 }
  | { type: 'camera' }
  | { type: 'photo' }
  | { type: 'photoOff' }
  | { type: 'map' }
  | { type: 'mapClose' }
  | { type: 'zoom'; step: number }
  /** Right stick: look around (radians this frame; `dy` up). */
  | { type: 'look'; dx: number; dy: number };

export type PadMode = 'walk' | 'build' | 'menu';

/** What the pad looked like last time, to see which buttons were just pressed. */
export interface PadMemory {
  pressed: boolean[];
  nav: Direction | null;
  /** Seconds until a held direction moves the focus again. */
  navWait: number;
}

export const freshMemory = (): PadMemory => ({ pressed: [], nav: null, navWait: 0 });

export type PadMove = Pick<SimInput, 'forward' | 'turn' | 'run'>;
export type PadPresses = Pick<SimInput, 'interact' | 'fire' | 'cloud' | 'trap'>;

export interface PadRead {
  move: PadMove;
  presses: PadPresses;
  commands: PadCommand[];
  memory: PadMemory;
}

const dead = (v: number) => (Math.abs(v) < DEAD_ZONE ? 0 : v);
const isDown = (pad: PadLike, b: number) => {
  const button = pad.buttons[b];
  return button ? button.pressed || button.value > 0.5 : false;
};

/** The direction the stick or the cross points at, for menus. */
function direction(pad: PadLike): Direction | null {
  const x = dead(pad.axes[0] ?? 0);
  const y = dead(pad.axes[1] ?? 0);
  if (isDown(pad, PAD.UP)) return 'up';
  if (isDown(pad, PAD.DOWN)) return 'down';
  if (isDown(pad, PAD.LEFT)) return 'left';
  if (isDown(pad, PAD.RIGHT)) return 'right';
  if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) return null;
  if (Math.abs(y) >= Math.abs(x)) return y < 0 ? 'up' : 'down';
  return x < 0 ? 'left' : 'right';
}

const NO_PRESSES: PadPresses = { interact: false, fire: false, cloud: false, trap: false };

/**
 * Reads a gamepad: walking for the 3D world, button presses, and commands for the page.
 * `dt` is the time since the last read (for repeating menu moves while a direction is held).
 */
export function readPad(pad: PadLike, memory: PadMemory, mode: PadMode, dt: number): PadRead {
  const pressed = pad.buttons.map((_, b) => isDown(pad, b));
  const tap = (b: number) => (pressed[b] ?? false) && !(memory.pressed[b] ?? false);
  const commands: PadCommand[] = [];
  let move: PadMove = { forward: 0, turn: 0, run: false };
  let presses = NO_PRESSES;
  let nav: Direction | null = null;
  let navWait = 0;

  if (mode === 'menu') {
    nav = direction(pad);
    if (nav && nav !== memory.nav) {
      commands.push({ type: 'focus', direction: nav });
      navWait = NAV_FIRST_REPEAT;
    } else if (nav) {
      navWait = memory.navWait - dt;
      if (navWait <= 0) {
        commands.push({ type: 'focus', direction: nav });
        navWait = NAV_REPEAT;
      }
    }
    if (tap(PAD.A)) commands.push({ type: 'click' });
    if (tap(PAD.B) || tap(PAD.BACK)) commands.push({ type: 'back' });
    if (tap(PAD.LB)) commands.push({ type: 'tab', step: -1 });
    if (tap(PAD.RB)) commands.push({ type: 'tab', step: 1 });
    // The map button closes the big map too, as it opened it.
    if (tap(PAD.L3)) commands.push({ type: 'mapClose' });
  } else {
    const cross =
      (isDown(pad, PAD.UP) ? 1 : 0) - (isDown(pad, PAD.DOWN) && mode === 'build' ? 1 : 0);
    const forward = Math.max(-1, Math.min(1, -dead(pad.axes[1] ?? 0) + cross));
    const turnCross = (isDown(pad, PAD.LEFT) ? 1 : 0) - (isDown(pad, PAD.RIGHT) ? 1 : 0);
    const turn = Math.max(-1, Math.min(1, -dead(pad.axes[0] ?? 0) + turnCross));
    move = { forward, turn, run: isDown(pad, PAD.LT) };
    presses = { ...NO_PRESSES, interact: tap(PAD.A) };
    if (mode === 'walk') {
      presses = {
        interact: tap(PAD.A),
        fire: tap(PAD.RT) || tap(PAD.RB),
        cloud: tap(PAD.X),
        trap: tap(PAD.DOWN),
      };
      if (tap(PAD.Y)) commands.push({ type: 'ride' });
      if (tap(PAD.START)) commands.push({ type: 'build' });
      if (tap(PAD.R3)) commands.push({ type: 'camera' });
      if (tap(PAD.BACK)) commands.push({ type: 'bag' });
      if (tap(PAD.LB)) commands.push({ type: 'photo' });
      if (tap(PAD.B)) commands.push({ type: 'photoOff' });
      if (tap(PAD.L3)) commands.push({ type: 'map' });
      // The right stick looks around; with LT held, up and down bring the camera nearer.
      const sx = dead(pad.axes[2] ?? 0);
      const sy = dead(pad.axes[3] ?? 0);
      if (isDown(pad, PAD.LT)) {
        if (sy !== 0) commands.push({ type: 'zoom', step: sy * PAD_ZOOM_SPEED * dt });
      } else if (sx !== 0 || sy !== 0) {
        commands.push({
          type: 'look',
          dx: sx * PAD_LOOK_SPEED * dt,
          dy: -sy * PAD_LOOK_SPEED * dt,
        });
      }
    } else {
      if (tap(PAD.LB)) commands.push({ type: 'group', step: -1 });
      if (tap(PAD.RB)) commands.push({ type: 'group', step: 1 });
      if (tap(PAD.RT)) commands.push({ type: 'flip', step: 1 });
      if (tap(PAD.X)) commands.push({ type: 'rotate' });
      if (tap(PAD.Y)) commands.push({ type: 'remove' });
      if (tap(PAD.BACK)) commands.push({ type: 'move' });
      if (tap(PAD.B) || tap(PAD.START)) commands.push({ type: 'closeBuild' });
    }
  }
  return { move, presses, commands, memory: { pressed, nav, navWait } };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The menu button to move to from `from` in a direction: the nearest one that way, preferring
 * ones in line. Returns the index in `boxes`, or null when there is nothing that way.
 */
export function nextInDirection(
  boxes: readonly Box[],
  from: number,
  dir: Direction,
): number | null {
  const a = boxes[from];
  if (!a) return boxes.length > 0 ? 0 : null;
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  // Buttons inside a cone in that direction come first: a card a little lower in the next
  // column is not "down". Anything further to the side is only a fallback.
  let best: number | null = null;
  let bestScore = Infinity;
  let fallback: number | null = null;
  let fallbackScore = Infinity;
  for (const [k, b] of boxes.entries()) {
    if (k === from) continue;
    const dx = b.x + b.w / 2 - ax;
    const dy = b.y + b.h / 2 - ay;
    const along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 1) continue;
    const score = along + side * 2;
    if (side <= along * 2) {
      if (score < bestScore) {
        bestScore = score;
        best = k;
      }
    } else if (score < fallbackScore) {
      fallbackScore = score;
      fallback = k;
    }
  }
  return best ?? fallback;
}

/** Keyboard and gamepad together: the stronger push wins, any button press counts. */
export function mergeInput(keys: SimInput, move: PadMove, presses: PadPresses): SimInput {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  return {
    forward: clamp(keys.forward + move.forward),
    turn: clamp(keys.turn + move.turn),
    run: keys.run || move.run,
    interact: keys.interact || presses.interact,
    fire: keys.fire || presses.fire,
    cloud: keys.cloud || presses.cloud,
    trap: keys.trap || presses.trap,
  };
}
