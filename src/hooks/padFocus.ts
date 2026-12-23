import { nextInDirection, type Direction } from '@/game/gamepad';

/** Buttons the gamepad can reach: in the open panel (town, puzzle), visible and enabled. */
function menuButtons(): HTMLElement[] {
  const root = document.querySelector('.overlay') ?? document.body;
  return [...root.querySelectorAll<HTMLElement>('button:not([disabled])')].filter((b) => {
    const r = b.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
}

/** Moves the focus to the next button in a direction (the first one if none has it). */
export function moveFocus(direction: Direction) {
  const buttons = menuButtons();
  const from = buttons.findIndex((b) => b === document.activeElement);
  const boxes = buttons.map((b) => {
    const r = b.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
  const next = from < 0 ? 0 : nextInDirection(boxes, from, direction);
  const target = next === null ? undefined : buttons[next];
  target?.focus();
  target?.scrollIntoView({ block: 'nearest' });
}

/** A presses the focused button (or picks the first one). */
export function clickFocused() {
  const buttons = menuButtons();
  const focused = buttons.find((b) => b === document.activeElement);
  if (focused) focused.click();
  else buttons[0]?.focus();
}
