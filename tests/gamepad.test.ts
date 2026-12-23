import { describe, expect, it } from 'vitest';

import {
  freshMemory,
  mergeInput,
  nextInDirection,
  PAD,
  readPad,
  type PadLike,
  type PadMode,
} from '@/game/gamepad';
import { NO_INPUT } from '@/game/world3d/sim';

function pad(buttons: number[] = [], axes: [number, number] = [0, 0]): PadLike {
  return {
    buttons: Array.from({ length: 17 }, (_, b) => {
      const down = buttons.includes(b);
      return { pressed: down, value: down ? 1 : 0 };
    }),
    axes: [...axes, 0, 0],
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
      { type: 'flip', step: -1 },
      { type: 'rotate' },
      { type: 'closeBuild' },
    ]);
    expect(press('build', [PAD.RB]).commands).toEqual([{ type: 'flip', step: 1 }]);
    expect(press('build', [PAD.Y]).commands).toEqual([{ type: 'remove' }]);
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
});
