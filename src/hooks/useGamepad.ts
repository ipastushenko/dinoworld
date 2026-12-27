import { useCallback, useEffect, useRef, useState } from 'react';

import {
  freshMemory,
  readPad,
  type PadCommand,
  type PadLike,
  type PadMode,
  type PadMove,
  type PadPresses,
} from '@/game/gamepad';
import { noteAction, padActions } from '@/game/learn';
import { look } from '@/game/world3d/lookAround';

const STILL: PadMove = { forward: 0, turn: 0, run: false };
const NO_PRESSES: PadPresses = { interact: false, fire: false, cloud: false, trap: false };

export interface GamepadInput {
  /** A gamepad is plugged in (and has been touched, as browsers require). */
  connected: boolean;
  /** What the pad says for the walking simulation; a press is reported once. */
  read: () => { move: PadMove; presses: PadPresses };
}

function firstPad(): PadLike | null {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
  for (const pad of navigator.getGamepads()) if (pad?.connected) return pad;
  return null;
}

/** Polls the gamepad every frame; page commands (build, ride, menus) go to `onCommand`. */
export function useGamepad(mode: PadMode, onCommand: (command: PadCommand) => void): GamepadInput {
  const [connected, setConnected] = useState(false);
  const modeRef = useRef(mode);
  const commandRef = useRef(onCommand);
  const move = useRef<PadMove>(STILL);
  const presses = useRef<PadPresses>(NO_PRESSES);

  useEffect(() => {
    modeRef.current = mode;
    commandRef.current = onCommand;
  }, [mode, onCommand]);

  useEffect(() => {
    let memory = freshMemory();
    let last = performance.now();
    let frame = 0;
    let seen = false;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const pad = firstPad();
      if (!pad) {
        if (seen) {
          seen = false;
          setConnected(false);
          memory = freshMemory();
          move.current = STILL;
        }
        return;
      }
      if (!seen) {
        seen = true;
        setConnected(true);
      }
      const result = readPad(pad, memory, modeRef.current, dt);
      for (const a of padActions(move.current, result)) noteAction(a);
      memory = result.memory;
      move.current = result.move;
      const p = presses.current;
      presses.current = {
        interact: p.interact || result.presses.interact,
        fire: p.fire || result.presses.fire,
        cloud: p.cloud || result.presses.cloud,
        trap: p.trap || result.presses.trap,
      };
      // The stick holds the view while tilted; let go, and walking turns it back.
      const was = look.pad;
      look.pad = result.commands.some((c) => c.type === 'look');
      if (look.pad && !was) noteAction('look');
      for (const c of result.commands) commandRef.current(c);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);

  const read = useCallback(() => {
    const result = { move: move.current, presses: presses.current };
    presses.current = NO_PRESSES;
    return result;
  }, []);

  return { connected, read };
}
