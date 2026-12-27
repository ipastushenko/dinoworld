import { describe, expect, it } from 'vitest';

import {
  freshMemory,
  PAD_LOOK_SPEED,
  PAD_ZOOM_SPEED,
  mergeInput,
  nextInDirection,
  PAD,
  readPad,
  type PadLike,
  type PadMode,
} from '@/game/gamepad';
import { NO_INPUT } from '@/game/world3d/sim';

function pad(
  buttons: number[] = [],
  axes: [number, number] = [0, 0],
  right: [number, number] = [0, 0],
): PadLike {
  return {
    buttons: Array.from({ length: 17 }, (_, b) => {
      const down = buttons.includes(b);
      return { pressed: down, value: down ? 1 : 0 };
    }),
    axes: [...axes, ...right],
  };
}

/** Presses some buttons after a moment with nothing pressed. */
function press(mode: PadMode, buttons: number[], axes: [number, number] = [0, 0]) {
  const idle = readPad(pad(), freshMemory(), mode, 0.016);
  return readPad(pad(buttons, axes), idle.memory, mode, 0.016);
}

describe('gamepad', () => {
  it('the left stick walks and turns; a small push does nothing', () => {
    const r = press('walk', [], [-0.8, -1]);
    expect(r.move.forward).toBe(1);
    expect(r.move.turn).toBeCloseTo(0.8);
    expect(press('walk', [], [0.1, -0.15]).move).toEqual({ forward: 0, turn: 0, run: false });
    expect(press('walk', [PAD.LT]).move.run).toBe(true);
  });

  it('buttons act once per press, not while held', () => {
    const r = press('walk', [PAD.A, PAD.RT, PAD.X, PAD.DOWN]);
    expect(r.presses).toEqual({ interact: true, fire: true, cloud: true, trap: true });
    const held = readPad(pad([PAD.A, PAD.RT]), r.memory, 'walk', 0.016);
    expect(held.presses.interact).toBe(false);
    expect(held.presses.fire).toBe(false);
  });

  it('Y rides and Start opens building; in build mode the buttons build', () => {
    expect(press('walk', [PAD.Y]).commands).toEqual([{ type: 'ride' }]);
    expect(press('walk', [PAD.START]).commands).toEqual([{ type: 'build' }]);
    const b = press('build', [PAD.LB, PAD.X, PAD.B]);
    expect(b.commands).toEqual([
      { type: 'group', step: -1 },
      { type: 'rotate' },
      { type: 'closeBuild' },
    ]);
    expect(press('build', [PAD.RB]).commands).toEqual([{ type: 'group', step: 1 }]);
    expect(press('build', [PAD.RT]).commands).toEqual([{ type: 'flip', step: 1 }]);
    expect(press('build', [PAD.Y]).commands).toEqual([{ type: 'remove' }]);
    expect(press('build', [PAD.BACK]).commands).toEqual([{ type: 'move' }]);
    // No darts while building.
    expect(press('build', [PAD.RT]).presses.fire).toBe(false);
    expect(press('build', [PAD.A]).presses.interact).toBe(true);
  });

  it('in menus the cross moves the focus, repeating while held; A clicks, B goes back', () => {
    const first = press('menu', [PAD.RIGHT]);
    expect(first.commands).toEqual([{ type: 'focus', direction: 'right' }]);
    let m = first.memory;
    let moves = 0;
    for (let t = 0; t < 1; t += 0.05) {
      const r = readPad(pad([PAD.RIGHT]), m, 'menu', 0.05);
      moves += r.commands.length;
      m = r.memory;
    }
    expect(moves).toBeGreaterThanOrEqual(2);
    expect(moves).toBeLessThanOrEqual(5);
    expect(press('menu', [], [0, 0.9]).commands).toEqual([{ type: 'focus', direction: 'down' }]);
    expect(press('menu', [PAD.A]).commands).toEqual([{ type: 'click' }]);
    expect(press('menu', [PAD.B]).commands).toEqual([{ type: 'back' }]);
    // The stick does not walk in menus.
    expect(press('menu', [], [0, -1]).move.forward).toBe(0);
  });

  it('finds the next button in a direction', () => {
    // Two rows of three buttons.
    const boxes = [0, 1, 2, 3, 4, 5].map((k) => ({
      x: (k % 3) * 100,
      y: Math.floor(k / 3) * 50,
      w: 80,
      h: 30,
    }));
    expect(nextInDirection(boxes, 0, 'right')).toBe(1);
    expect(nextInDirection(boxes, 0, 'down')).toBe(3);
    expect(nextInDirection(boxes, 4, 'up')).toBe(1);
    expect(nextInDirection(boxes, 5, 'left')).toBe(4);
    expect(nextInDirection(boxes, 2, 'right')).toBeNull();
  });

  it('keyboard and gamepad work together', () => {
    const keys = { ...NO_INPUT, forward: 1, fire: true };
    const both = mergeInput(
      keys,
      { forward: 0.5, turn: -0.4, run: true },
      { interact: true, fire: false, cloud: false, trap: false },
    );
    expect(both).toMatchObject({ forward: 1, turn: -0.4, run: true, fire: true, interact: true });
  });

  it('LT + the right stick brings the camera nearer or farther, only while walking', () => {
    const down = readPad(pad([PAD.LT], [0, 0], [0, 1]), freshMemory(), 'walk', 0.5);
    expect(down.commands).toEqual([{ type: 'zoom', step: PAD_ZOOM_SPEED * 0.5 }]);
    const small = readPad(pad([PAD.LT], [0, 0], [0, 0.1]), freshMemory(), 'walk', 0.5);
    expect(small.commands).toEqual([]);
    expect(readPad(pad([PAD.LT], [0, 0], [0, 1]), freshMemory(), 'build', 0.5).commands).toEqual(
      [],
    );
  });

  it('the right stick alone looks around: right turns right, up looks up', () => {
    const up = readPad(pad([], [0, 0], [0, -1]), freshMemory(), 'walk', 0.5);
    expect(up.commands).toEqual([{ type: 'look', dx: 0, dy: PAD_LOOK_SPEED * 0.5 }]);
    const right = readPad(pad([], [0, 0], [1, 0]), freshMemory(), 'walk', 0.5);
    expect(right.commands).toEqual([{ type: 'look', dx: PAD_LOOK_SPEED * 0.5, dy: -0 }]);
    expect(readPad(pad([], [0, 0], [1, 0]), freshMemory(), 'build', 0.5).commands).toEqual([]);
  });

  it('every button in every mode does exactly what the table says, and nothing else', () => {
    type Effect = string;
    /** What a single press shows up as, in short words. */
    const effects = (mode: PadMode, button: number): Effect[] => {
      const r = press(mode, [button]);
      const out: Effect[] = [];
      for (const [k, v] of Object.entries(r.presses)) if (v) out.push(k);
      if (r.move.forward !== 0) out.push(r.move.forward > 0 ? 'forward' : 'back');
      if (r.move.turn !== 0) out.push(r.move.turn > 0 ? 'left' : 'right');
      if (r.move.run) out.push('run');
      for (const c of r.commands)
        out.push(
          c.type === 'flip'
            ? `flip${c.step}`
            : c.type === 'group'
              ? `group${c.step}`
              : c.type === 'focus'
                ? `focus-${c.direction}`
                : c.type,
        );
      return out;
    };
    const table: Record<PadMode, Partial<Record<number, Effect[]>>> = {
      walk: {
        [PAD.A]: ['interact'],
        [PAD.RT]: ['fire'],
        [PAD.RB]: ['fire'],
        [PAD.X]: ['cloud'],
        [PAD.DOWN]: ['trap'],
        [PAD.Y]: ['ride'],
        [PAD.START]: ['build'],
        [PAD.R3]: ['camera'],
        [PAD.BACK]: ['bag'],
        [PAD.LB]: ['photo'],
        [PAD.B]: ['photoOff'],
        [PAD.L3]: ['map'],
        [PAD.LT]: ['run'],
        [PAD.UP]: ['forward'],
        [PAD.LEFT]: ['left'],
        [PAD.RIGHT]: ['right'],
      },
      build: {
        [PAD.A]: ['interact'],
        [PAD.LB]: ['group-1'],
        [PAD.RB]: ['group1'],
        [PAD.RT]: ['flip1'],
        [PAD.X]: ['rotate'],
        [PAD.Y]: ['remove'],
        [PAD.BACK]: ['move'],
        [PAD.B]: ['closeBuild'],
        [PAD.START]: ['closeBuild'],
        [PAD.LT]: ['run'],
        [PAD.UP]: ['forward'],
        [PAD.DOWN]: ['back'],
        [PAD.LEFT]: ['left'],
        [PAD.RIGHT]: ['right'],
      },
      menu: {
        [PAD.A]: ['click'],
        [PAD.B]: ['back'],
        [PAD.BACK]: ['back'],
        [PAD.L3]: ['mapClose'],
        [PAD.LB]: ['tab'],
        [PAD.RB]: ['tab'],
        [PAD.UP]: ['focus-up'],
        [PAD.DOWN]: ['focus-down'],
        [PAD.LEFT]: ['focus-left'],
        [PAD.RIGHT]: ['focus-right'],
      },
    };
    for (const mode of ['walk', 'build', 'menu'] as const) {
      for (let button = 0; button < 17; button++) {
        expect(effects(mode, button), `${mode}: button ${button}`).toEqual(
          table[mode][button] ?? [],
        );
      }
    }
  });
});

describe('menu moves with the cross: uneven cards', () => {
  it('down goes to the next row, not to a slightly lower card beside', () => {
    const boxes = [
      { x: 400, y: 400, w: 60, h: 30 }, // Easy, first card
      { x: 640, y: 420, w: 60, h: 30 }, // Easy, next card (a little lower)
      { x: 170, y: 660, w: 60, h: 30 }, // Easy, the card in the next row
    ];
    expect(nextInDirection(boxes, 0, 'down')).toBe(2);
    expect(nextInDirection(boxes, 0, 'right')).toBe(1);
  });
});
