import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  facing,
  fakePad,
  findOpen,
  landmarks,
  openGame,
  openHelp,
  setPad,
  shot,
  teleport,
  waitForChunks,
  setLanguage,
  type Vec2,
} from './helpers';
import { solution } from './solvers';

/**
 * Every key and every gamepad button from the help lines, in every mode: the forest, build
 * mode, the town, the puzzles and the poachers' camps. Each action is tried with the keyboard
 * and with the gamepad.
 */

const PAD = {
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
  L3: 10,
} as const;
const UP = 12;
const DOWN = 13;
const LEFT = 14;
const RIGHT = 15;

interface Hero extends Vec2 {
  angle: number;
}
interface Wild extends Vec2 {
  id: string;
  mode: string;
  guard?: number;
}
interface CtlSim {
  hero: Hero;
  time: number;
  hunt: { wild: Wild[] };
}
interface Board {
  kind: string;
  size: number;
  tiles: number[];
  lit: boolean[];
  cards: { symbol: string; matched: boolean }[];
  open: number[];
  lock: { code: number[] };
  attempt: number[];
}
interface CtlGame {
  screen: string;
  darts: number;
  nets: number;
  riding: number | null;
  dinos: { id: number; species: string; pen: number | null }[];
  farm: { stars: number; buildings: { kind: string }[] };
  puzzle: { board: Board; solved: boolean } | null;
  field: { puzzle: { board: Board; solved: boolean } } | null;
  cityTab: string;
  farmMenu?: unknown;
}

const ctlSim = (page: Page) => page.evaluate(() => (window.__dino?.sim as () => CtlSim)());
const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => CtlGame)());
const give = (page: Page, patch: object) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: object) => void)(p);
  }, patch);
const dispatch = (page: Page, action: object) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: object) => void)(a);
  }, action);

/** Waits for `n` animation frames: the game reads the gamepad once per frame. */
const frames = (page: Page, n: number) =>
  page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let left = count;
        const next = () => {
          left -= 1;
          if (left <= 0) resolve();
          else requestAnimationFrame(next);
        };
        requestAnimationFrame(next);
      }),
    n,
  );

/** One press of a button: held for exactly two frames, then let go for two. */
async function press(page: Page, button: number) {
  await setPad(page, [button]);
  await frames(page, 2);
  await setPad(page, []);
  await frames(page, 2);
}

/**
 * Holds keys (or a stick) for `n` frames, then lets go. Counted in frames, not milliseconds:
 * a slow test browser draws few frames, and the game moves at most a quarter second per frame.
 */
async function holdKeys(page: Page, keys: string[], n: number) {
  for (const k of keys) await page.keyboard.down(k);
  await frames(page, n);
  for (const k of [...keys].reverse()) await page.keyboard.up(k);
  await frames(page, 2);
}
async function holdPad(page: Page, buttons: number[], axes: number[], n: number) {
  await setPad(page, buttons, axes);
  await frames(page, n);
  await setPad(page, []);
  await frames(page, 2);
}

/** Keys (or a stick) pressed until `off`: for measuring speed while held. */
interface Held {
  on: () => Promise<void>;
  off: () => Promise<void>;
}
const keysOn = (page: Page, keys: string[]): Held => ({
  on: async () => {
    for (const k of keys) await page.keyboard.down(k);
  },
  off: async () => {
    for (const k of [...keys].reverse()) await page.keyboard.up(k);
  },
});
const padOn = (page: Page, buttons: number[], axes: number[]): Held => ({
  on: () => setPad(page, buttons, axes),
  off: () => setPad(page, []),
});

const moved = (a: Hero, b: Hero) => Math.hypot(b.x - a.x, b.z - a.z);
/** How far the hero went along the way he was looking (negative: backwards). */
const ahead = (a: Hero, b: Hero) =>
  (b.x - a.x) * Math.sin(a.angle) + (b.z - a.z) * Math.cos(a.angle);
const turned = (a: Hero, b: Hero) =>
  Math.atan2(Math.sin(b.angle - a.angle), Math.cos(b.angle - a.angle));

/**
 * Moves the gamepad focus to `target` with the cross, then presses A: a gamepad-only click.
 */
async function padClick(page: Page, target: Locator) {
  const trail: string[] = [];
  for (let k = 0; k < 40; k++) {
    trail.push(
      await page.evaluate(() => {
        const a = document.activeElement;
        const r = a?.getBoundingClientRect();
        return `${a?.textContent.slice(0, 12) ?? '-'}@${Math.round(r?.left ?? 0)},${Math.round(r?.top ?? 0)}`;
      }),
    );
    const where = await target.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const a = document.activeElement;
      const f = a instanceof HTMLElement && a !== document.body ? a.getBoundingClientRect() : null;
      return {
        same: a === el,
        dx: f ? r.left + r.width / 2 - (f.left + f.width / 2) : 0,
        dy: f ? r.top + r.height / 2 - (f.top + f.height / 2) : 0,
        none: f === null,
      };
    });
    if (where.same) {
      await press(page, PAD.A);
      return;
    }
    if (where.none) {
      await press(page, RIGHT);
      continue;
    }
    // Go the way the target mostly is (cards in a row are not always level).
    if (Math.abs(where.dy) > Math.abs(where.dx)) await press(page, where.dy > 0 ? DOWN : UP);
    else await press(page, where.dx > 0 ? RIGHT : LEFT);
  }
  const goal = await target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return `${el.textContent.slice(0, 12)}@${Math.round(r.left)},${Math.round(r.top)}`;
  });
  throw new Error(`the gamepad focus never got to ${goal}; trail ${trail.join(' > ')}`);
}

const cellsOf = (page: Page, kind: string) =>
  page.locator(
    kind === 'wires'
      ? '.wire-cell'
      : kind === 'lock'
        ? '.lock-keys button'
        : '.puzzle .p-grid button',
  );

// --- The test ---------------------------------------------------------------------------

test('controls: every key and gamepad button does what the help says', async ({ page }) => {
  test.setTimeout(2_700_000);
  await fakePad(page);
  const errors = await openGame(page);
  await give(page, {
    darts: 60,
    nets: 6,
    coins: 999,
    planks: 999,
    metal: 999,
    upgrades: { range: true, cloud: true, net: true },
  });

  // ---------- The help lines: every key there is one this test presses ----------
  const KEYS_TESTED = [
    'WASD',
    'Shift',
    'Space',
    'Пробел',
    'Razmak',
    'F',
    'T',
    'E',
    'B',
    'R',
    'V',
    '🖱️ drag the mouse',
    '🖱️ тяни мышью',
    '🖱️ vuci mišem',
    'P',
    'M',
    'J',
    'L',
    'N',
    'Z',
    'F1',
  ];
  const PAD_TESTED = [
    'Stick',
    'Стик',
    'Palica',
    'LT',
    'RT',
    'A',
    'X',
    '↓',
    'Y',
    'Start',
    'Back',
    'R3',
    'right stick',
    'правый стик',
    'desna palica',
    'LB',
    'L3',
  ];
  // The Buttons window (H): one line per button, "keys — what they do".
  const helpKeys = async () =>
    (await page.locator('.hud-help li').allInnerTexts()).map(
      (line) => line.split('—')[0]?.trim() ?? '',
    );
  for (const [lang, flag] of [
    ['en', 'English'],
    ['ru', 'Русский'],
    ['sr', 'Srpski'],
  ] as const) {
    await setLanguage(page, flag);
    await openHelp(page);
    await expect(page.locator('.hud-help')).toContainText('🎮', { timeout: 30_000 });
    for (const k of await helpKeys()) expect(PAD_TESTED, `${lang} pad: ${k}`).toContain(k);
    await shot(page, `controls-help-pad-${lang}`);
    await page.evaluate(() => {
      window.__pad = null;
    });
    await openHelp(page);
    await expect(page.locator('.hud-help')).not.toContainText('🎮', { timeout: 30_000 });
    for (const k of await helpKeys()) expect(KEYS_TESTED, `${lang} keys: ${k}`).toContain(k);
    await shot(page, `controls-help-keys-${lang}`);
    await setPad(page, []);
  }
  await setLanguage(page, 'English');
  await expect(page.locator('.hud-help')).toHaveCount(0);

  // L opens the 🔍 lens: what the map shows. Its choice is the big map's too; the way home
  // and the goal stay on.
  await page.locator('.world-canvas canvas').click();
  await page.keyboard.press('KeyL');
  const lens = page.locator('.hud-lens');
  await expect(lens).toBeVisible({ timeout: 30_000 });
  await lens.locator('.lens-toggle[data-group="page"]').click();
  await expect(lens.locator('.lens-toggle[data-group="page"]')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(lens.locator('.lens-toggle[data-group="home"]')).toBeDisabled();
  await shot(page, 'controls-lens');
  await page.keyboard.press('KeyL');
  await expect(lens).toHaveCount(0);
  await page.keyboard.press('KeyM');
  await expect(page.locator('.legend-toggle[data-group="page"]')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await page.locator('.legend-toggle[data-group="page"]').click();
  await page.keyboard.press('KeyM');
  await expect(page.locator('.big-map')).toHaveCount(0);
  await page.locator('.world-canvas canvas').click();

  // N takes the newest note off the rope.
  const notes = page.locator('.notes .note');
  await page.evaluate(() => {
    (window.__dino?.dispatch as (x: unknown) => void)({
      type: 'note',
      message: { key: 'msg.diary.found', params: { n: 1, total: 16, title: '…' } },
    });
  });
  await expect(page.locator('.hud-message')).toContainText('📖', { timeout: 30_000 });
  const before = await notes.count();
  await page.keyboard.press('KeyN');
  await expect(notes).toHaveCount(before - 1);

  // Z hides the whole interface (only the valley stays) and brings it back.
  await page.keyboard.press('KeyZ');
  await expect(page.locator('main.game.bare')).toHaveCount(1);
  await expect(page.locator('.hud-top')).toBeHidden();
  await expect(page.locator('.hud-minimap')).toBeHidden();
  await expect(page.locator('.bare-hint')).toBeVisible();
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.hud-top')).toBeVisible();
  await expect(page.locator('.bare-hint')).toHaveCount(0);

  // J opens the journal, Escape closes it.
  await page.keyboard.press('KeyJ');
  await expect(page.locator('.journal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.journal')).toBeHidden();
  await page.locator('.world-canvas canvas').click();

  // ---------- The forest: walking ----------
  const meadow = (await findOpen(page, 14)) ?? (await findOpen(page, 9));
  expect(meadow).toBeTruthy();
  if (!meadow) return;
  const toMeadow = async () => {
    await teleport(page, meadow.x, meadow.z, 0.3, 400);
    await page.evaluate(() => {
      (window.__dino?.clearWild as () => void)();
    });
  };
  await toMeadow();
  await waitForChunks(page);

  const ways: {
    name: string;
    forward: () => Promise<void>;
    back: () => Promise<void>;
    left: () => Promise<void>;
    right: () => Promise<void>;
    walk: Held;
    run: Held;
  }[] = [
    {
      name: 'keyboard WASD',
      forward: () => holdKeys(page, ['KeyW'], 8),
      back: () => holdKeys(page, ['KeyS'], 8),
      left: () => holdKeys(page, ['KeyA'], 6),
      right: () => holdKeys(page, ['KeyD'], 6),
      walk: keysOn(page, ['KeyW']),
      run: keysOn(page, ['ShiftLeft', 'KeyW']),
    },
    {
      name: 'keyboard arrows',
      forward: () => holdKeys(page, ['ArrowUp'], 8),
      back: () => holdKeys(page, ['ArrowDown'], 8),
      left: () => holdKeys(page, ['ArrowLeft'], 6),
      right: () => holdKeys(page, ['ArrowRight'], 6),
      walk: keysOn(page, ['ArrowUp']),
      run: keysOn(page, ['ShiftRight', 'ArrowUp']),
    },
    {
      name: 'gamepad stick',
      forward: () => holdPad(page, [], [0, -1, 0, 0], 8),
      back: () => holdPad(page, [], [0, 1, 0, 0], 8),
      left: () => holdPad(page, [], [-1, 0, 0, 0], 6),
      right: () => holdPad(page, [], [1, 0, 0, 0], 6),
      walk: padOn(page, [], [0, -1, 0, 0]),
      run: padOn(page, [PAD.LT], [0, -1, 0, 0]),
    },
  ];
  for (const w of ways) {
    await toMeadow();
    let a = (await ctlSim(page)).hero;
    await w.forward();
    let b = (await ctlSim(page)).hero;
    expect(ahead(a, b), `${w.name}: forward`).toBeGreaterThan(0.5);
    a = b;
    await w.back();
    b = (await ctlSim(page)).hero;
    expect(ahead(a, b), `${w.name}: back`).toBeLessThan(-0.3);
    a = b;
    await w.left();
    b = (await ctlSim(page)).hero;
    const left = turned(a, b);
    a = b;
    await w.right();
    b = (await ctlSim(page)).hero;
    const right = turned(a, b);
    expect(Math.abs(left), `${w.name}: left turns`).toBeGreaterThan(0.2);
    expect(Math.sign(left), `${w.name}: left and right turn opposite ways`).toBe(-Math.sign(right));
    // Running is faster than walking (speed: metres per second of game time).
    // Measured only while the keys are down and the hero is already going.
    const speed = async (held: Held) => {
      await toMeadow();
      await held.on();
      await frames(page, 3);
      const a0 = await ctlSim(page);
      await frames(page, 6);
      const b0 = await ctlSim(page);
      await held.off();
      await frames(page, 2);
      return moved(a0.hero, b0.hero) / Math.max(0.01, b0.time - a0.time);
    };
    const walked = await speed(w.walk);
    const ran = await speed(w.run);
    expect(
      ran,
      `${w.name}: running is faster (${walked.toFixed(1)} → ${ran.toFixed(1)} m/s)`,
    ).toBeGreaterThan(walked * 1.3);
    // Let go: the hero stops.
    const still = (await ctlSim(page)).hero;
    await frames(page, 4);
    expect(moved(still, (await ctlSim(page)).hero), `${w.name}: stops when let go`).toBeLessThan(
      0.3,
    );
  }
  await shot(page, 'controls-01-walked');

  // ---------- Camera views: V goes round them, the wheel brings it nearer or farther ----------
  const savedView = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('dinoworld.camera') ?? '{}') as { zoom?: number },
    );
  for (const mode of ['close', 'high', 'first']) {
    await page.keyboard.press('KeyV');
    await expect(page.locator(`.camera-hint[data-mode="${mode}"]`)).toBeVisible();
    await expect(page.locator('.crosshair')).toHaveCount(mode === 'first' ? 1 : 0);
    await page.waitForTimeout(900);
    await shot(page, `controls-01-camera-${mode}`);
  }
  await page.keyboard.press('KeyV');
  await expect(page.locator('.camera-hint[data-mode="normal"]')).toBeVisible();
  await page.mouse.move(640, 420);
  await page.mouse.wheel(0, 400);
  await expect.poll(async () => (await savedView()).zoom ?? 1).toBeGreaterThan(1.1);
  await page.waitForTimeout(800);
  await shot(page, 'controls-01-camera-far');
  for (let k = 0; k < 8; k++) await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await savedView()).zoom ?? 1).toBeLessThan(0.7);
  for (let k = 0; k < 4; k++) await page.mouse.wheel(0, 400);
  await expect.poll(async () => (await savedView()).zoom ?? 1).toBeGreaterThan(0.9);

  // ---------- Looking around: drag the mouse up to the sky; walking brings the view back ----------
  const lookNow = () =>
    page.evaluate(() => {
      const d = window.__dino as Record<string, unknown>;
      const l = d.look as { yaw: number; pitch: number };
      return { yaw: l.yaw, pitch: l.pitch, up: (d.cameraUp as () => number)() };
    });
  const flatUp = (await lookNow()).up;
  await page.mouse.move(640, 560);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(600, 300, { steps: 12 });
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(1200);
  const sky = await lookNow();
  expect(sky.pitch).toBeGreaterThan(0.8);
  // The camera now looks well above the horizon (at the sky), not down at the hero.
  expect(sky.up).toBeGreaterThan(0.5);
  expect(flatUp).toBeLessThan(0);
  await shot(page, 'controls-01-look-sky');
  // Standing still, the view stays.
  await page.waitForTimeout(1000);
  expect((await lookNow()).pitch).toBeGreaterThan(0.8);
  // A few steps, and the camera is behind the back again.
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyW');
  await expect
    .poll(async () => {
      const l = await lookNow();
      return Math.abs(l.pitch) + Math.abs(l.yaw);
    })
    .toBeLessThan(0.02);

  // ---------- The photo camera (P, LB) and the big map (M, L3) ----------
  await page.keyboard.press('KeyP');
  await expect(page.locator('.photo-frame')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.photo-frame')).toBeHidden();
  await press(page, PAD.LB);
  await expect(page.locator('.photo-frame')).toBeVisible();
  await press(page, PAD.B);
  await expect(page.locator('.photo-frame')).toBeHidden();
  await page.keyboard.press('KeyM');
  await expect(page.locator('.big-map')).toBeVisible();
  await page.keyboard.press('KeyM');
  await expect(page.locator('.big-map')).toBeHidden();
  await press(page, PAD.L3);
  await expect(page.locator('.big-map')).toBeVisible();
  await press(page, PAD.L3);
  await expect(page.locator('.big-map')).toBeHidden();
  await page.locator('.world-canvas canvas').click();

  // ---------- The forest: darts, the cloud, nets, E ----------
  /** Waits until the game state passes a check. */
  const waitGame = (check: (g: CtlGame) => boolean) =>
    expect.poll(async () => check(await game(page)), { timeout: 30_000 }).toBe(true);
  const presses: { name: string; key: string; button: number }[] = [
    { name: 'keyboard', key: 'Space', button: -1 },
    { name: 'gamepad', key: '', button: PAD.RT },
  ];
  for (const p of presses) {
    // A dart: one press, one dart (holding the trigger does not keep shooting).
    let s = await game(page);
    if (p.key) await page.keyboard.press('Space');
    else await holdPad(page, [PAD.RT], [0, 0, 0, 0], 6);
    await waitGame((g) => g.darts === s.darts - 1);
    await page.waitForTimeout(1500);
    expect((await game(page)).darts, `${p.name}: a held trigger shoots once`).toBe(s.darts - 1);
    // The sleep cloud.
    s = await game(page);
    if (p.key) await page.keyboard.press('KeyF');
    else await press(page, PAD.X);
    await waitGame((g) => g.darts < s.darts);
    // A net.
    s = await game(page);
    if (p.key) await page.keyboard.press('KeyT');
    else await press(page, DOWN);
    await waitGame((g) => g.nets === s.nets - 1);
    // E / A takes a sleeping dinosaur home.
    s = await game(page);
    await page.evaluate((who) => {
      const d = window.__dino;
      const h = (d?.sim as () => CtlSim)().hero;
      (d?.placeDino as (spot: unknown, extra: unknown) => void)(
        {
          id: `ctl/${who}`,
          species: 'triceratops',
          color: 'normal',
          baby: false,
          x: h.x + Math.sin(h.angle) * 2,
          z: h.z + Math.cos(h.angle) * 2,
        },
        { mode: 'sleep', until: 1e9, sleepiness: 9 },
      );
    }, p.name);
    await frames(page, 3);
    if (p.key) await page.keyboard.press('KeyE');
    else await press(page, PAD.A);
    await waitGame((g) => g.dinos.length === s.dinos.length + 1);
  }
  await shot(page, 'controls-02-forest-actions');

  // ---------- Build mode, next to home ----------
  const marks = await landmarks(page);
  const plot = (
    marks as unknown as {
      farm: Vec2 & { rect: { minX: number; minZ: number; maxX: number; maxZ: number } };
    }
  ).farm;
  const spot = (fx: number, fz: number) => ({
    x: plot.rect.minX + (plot.rect.maxX - plot.rect.minX) * fx,
    z: plot.rect.minZ + (plot.rect.maxZ - plot.rect.minZ) * fz,
  });
  const bar = page.locator('.build-bar');
  const picked = page.locator('.build-item[aria-pressed="true"]');
  const rot = async () => Number(await bar.getAttribute('data-rot'));

  // Keyboard: tabs of buildings, keys on the open tab, tools.
  await teleport(page, spot(0.3, 0.3).x, spot(0.3, 0.3).z, 0, 800);
  await waitForChunks(page);
  await page.keyboard.press('KeyB');
  await expect(bar).toBeVisible();
  const tabOpen = (group: string) =>
    expect(page.locator(`.build-tab[data-group="${group}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  await tabOpen('pens');
  const names = await page.locator('.build-item:not(.tool) .name').allInnerTexts();
  expect(names.length).toBeGreaterThanOrEqual(3);
  await page.keyboard.press('Digit3');
  await expect(picked.locator('.name')).toHaveText(names[2] ?? '');
  await page.keyboard.press('Digit1');
  await page.keyboard.press('KeyC');
  await expect(picked.locator('.name')).toHaveText(names[1] ?? '');
  await page.keyboard.press('KeyZ');
  await page.keyboard.press('KeyZ');
  await expect(picked.locator('.name')).toHaveText(names.at(-1) ?? '');
  await page.keyboard.press('Tab');
  await tabOpen('care');
  await page.keyboard.press('Shift+Tab');
  await tabOpen('pens');
  await page.keyboard.press('Shift+Tab');
  await tabOpen('special');
  // Every tab fits on the screen.
  for (const group of ['pens', 'care', 'beauty', 'special']) {
    await page.locator(`.build-tab[data-group="${group}"]`).click();
    const box = await page.locator('.build-items').boundingBox();
    const view = page.viewportSize();
    expect(box && view && box.x >= 0 && box.x + box.width <= view.width).toBe(true);
  }
  const r0 = await rot();
  await page.keyboard.press('KeyQ');
  expect(await rot()).toBe((r0 + 1) % 4);
  await page.keyboard.press('KeyX');
  await expect(page.locator('.build-item.remove')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('KeyM');
  await expect(page.locator('.build-item.move')).toHaveAttribute('aria-pressed', 'true');
  // Space does not shoot while building.
  let s = await game(page);
  await page.keyboard.press('Space');
  await frames(page, 4);
  expect((await game(page)).darts).toBe(s.darts);
  // E builds a garden bed (the first one on the "food and care" tab).
  await page.locator('.build-tab[data-group="care"]').click();
  await page.keyboard.press('Digit1');
  await expect(picked).toHaveAttribute('data-kind', 'garden');
  s = await game(page);
  await page.keyboard.press('KeyE');
  await waitGame((g) => g.farm.buildings.length === s.farm.buildings.length + 1);
  await shot(page, 'controls-03-built-keys');
  await page.keyboard.press('Escape');
  await expect(bar).toBeHidden();
  await page.keyboard.press('KeyB');
  await expect(bar).toBeVisible();
  await page.keyboard.press('KeyB');
  await expect(bar).toBeHidden();

  // Gamepad: LB/RB change tabs, RT flips on the tab, Back takes the move tool.
  await teleport(page, spot(0.7, 0.6).x, spot(0.7, 0.6).z, 0, 800);
  await press(page, PAD.START);
  await expect(bar).toBeVisible();
  await expect(picked.locator('.name')).toHaveText(names[0] ?? '');
  await press(page, PAD.RT);
  await expect(picked.locator('.name')).toHaveText(names[1] ?? '');
  await press(page, PAD.RB);
  await tabOpen('care');
  await press(page, PAD.LB);
  await press(page, PAD.LB);
  await tabOpen('special');
  const r1 = await rot();
  await press(page, PAD.X);
  expect(await rot()).toBe((r1 + 1) % 4);
  await press(page, PAD.Y);
  await expect(page.locator('.build-item.remove')).toHaveAttribute('aria-pressed', 'true');
  await press(page, PAD.BACK);
  await expect(page.locator('.build-item.move')).toHaveAttribute('aria-pressed', 'true');
  s = await game(page);
  await press(page, PAD.RT); // no dart: from a tool RT goes back to the first building
  await frames(page, 2);
  expect((await game(page)).darts).toBe(s.darts);
  await press(page, PAD.RB); // special → pens
  await press(page, PAD.RB); // pens → food and care: the garden bed
  await expect(picked).toHaveAttribute('data-kind', 'garden');
  s = await game(page);
  await press(page, PAD.A);
  await waitGame((g) => g.farm.buildings.length === s.farm.buildings.length + 1);
  await press(page, PAD.B);
  await expect(bar).toBeHidden();
  await press(page, PAD.START);
  await expect(bar).toBeVisible();
  await press(page, PAD.START);
  await expect(bar).toBeHidden();

  // ---------- Riding: R and Y ----------
  await give(page, { farm: { ...(await game(page)).farm, stars: 2 } });
  await teleport(page, spot(0.35, 0.75).x, spot(0.35, 0.75).z, 0, 600);
  await page.keyboard.press('KeyB');
  await page.keyboard.press('Digit2'); // the meat-eaters' pen
  s = await game(page);
  await page.keyboard.press('KeyE');
  await waitGame((g) => g.farm.buildings.length === s.farm.buildings.length + 1);
  await page.keyboard.press('Escape');
  await dispatch(page, { type: 'caught', species: 'raptor', color: 'normal', baby: false });
  await page.keyboard.press('KeyR');
  await waitGame((g) => g.riding !== null);
  await expect(page.locator('.riding')).toBeVisible();
  await page.keyboard.press('KeyR');
  await waitGame((g) => g.riding === null);
  await press(page, PAD.Y);
  await waitGame((g) => g.riding !== null);
  await press(page, PAD.Y);
  await waitGame((g) => g.riding === null);
  // R does nothing while building.
  await page.keyboard.press('KeyB');
  await page.keyboard.press('KeyR');
  await frames(page, 3);
  expect((await game(page)).riding).toBeNull();
  await page.keyboard.press('Escape');

  // ---------- The town: Tab and Enter, the cross and A, B goes back ----------
  await dispatch(page, { type: 'enterCity' });
  await expect(page.locator('.city')).toBeVisible();
  const tab = (name: string) => page.locator('.tabs button', { hasText: name });
  // Keyboard: Tab until the "Puzzles" tab has the focus, then Enter.
  const work = tab('Puzzles');
  for (let k = 0; k < 30 && !(await work.evaluate((el) => el === document.activeElement)); k++)
    await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(work).toHaveAttribute('aria-pressed', 'true');
  // Gamepad: the cross moves to the "Shop" tab, A opens it.
  await padClick(page, tab('Shop'));
  await expect(tab('Shop')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'controls-04-town-pad');
  await press(page, PAD.B);
  await expect(page.locator('.city')).toBeHidden();
  // Keyboard: the "leave" button with Enter.
  await dispatch(page, { type: 'enterCity' });
  const leave = page.locator('.city .leave');
  for (let k = 0; k < 40 && !(await leave.evaluate((el) => el === document.activeElement)); k++)
    await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('.city')).toBeHidden();

  // ---------- Every puzzle in the puzzle tent, with the gamepad only ----------
  await dispatch(page, { type: 'enterCity' });
  await padClick(page, tab('Puzzles'));
  await expect(tab('Puzzles')).toHaveAttribute('aria-pressed', 'true');
  const cards = page.locator('.puzzle-card');
  const kinds = await cards.count();
  for (let k = 0; k < kinds; k++) {
    await padClick(page, cards.nth(k).getByRole('button').first());
    await expect(page.locator('.puzzle .p-grid, .puzzle .lock').first()).toBeVisible();
    const board = (await game(page)).puzzle?.board;
    expect(board).toBeTruthy();
    if (!board) return;
    for (const index of solution(board)) await padClick(page, cellsOf(page, board.kind).nth(index));
    await page.waitForFunction(() => (window.__dino?.state as () => CtlGame)().puzzle?.solved);
    await shot(page, `controls-05-puzzle-${board.kind}`);
    // B gives the board up / goes back to the list.
    await press(page, PAD.B);
    await expect(page.locator('.puzzle-chooser')).toBeVisible();
  }
  await press(page, PAD.B);
  await expect(page.locator('.city')).toBeHidden();

  // ---------- The poachers' camp ----------
  const camp = marks.camps[0];
  expect(camp).toBeTruthy();
  if (!camp) return;
  const cage = { x: camp.x + 1.5, z: camp.z };
  await teleport(page, cage.x, cage.z, facing(cage, camp), 600);
  await waitForChunks(page);
  expect((await game(page)).farmMenu ?? null).toBeNull();
  await page.waitForFunction(() =>
    (window.__dino?.sim as () => CtlSim)().hunt.wild.some((d) => d.guard === 0),
  );
  // A dart from the gamepad puts the guard to sleep.
  const guard = (await ctlSim(page)).hunt.wild.find((d) => d.guard === 0);
  for (let k = 0; k < 20; k++) {
    const sim = await ctlSim(page);
    const d = sim.hunt.wild.find((w) => w.id === guard?.id);
    if (!d || d.mode === 'sleep') break;
    const angle = facing(sim.hero, d);
    await teleport(page, d.x - Math.sin(angle) * 8, d.z - Math.cos(angle) * 8, angle, 200);
    await press(page, PAD.RT);
    await page.waitForTimeout(700);
  }
  expect((await ctlSim(page)).hunt.wild.find((w) => w.id === guard?.id)?.mode).toBe('sleep');
  // A at the cage opens the lock; B walks away; E opens it again, and B and R do nothing there.
  await teleport(page, cage.x, cage.z, facing(cage, camp), 400);
  await expect(async () => {
    await press(page, PAD.A);
    await expect(page.locator('.field-puzzle')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await press(page, PAD.B);
  await expect(page.locator('.field-puzzle')).toBeHidden();
  await expect(async () => {
    await page.keyboard.press('KeyE');
    await expect(page.locator('.field-puzzle')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await frames(page, 3);
  await expect(page.locator('.field-puzzle')).toBeVisible();
  await page.keyboard.press('KeyB');
  await page.keyboard.press('KeyR');
  await frames(page, 3);
  await expect(bar).toBeHidden();
  expect((await game(page)).riding).toBeNull();
  // The lock, with the gamepad.
  const lock = (await game(page)).field?.puzzle.board;
  for (const sym of lock?.lock.code ?? [])
    await padClick(page, page.locator('.lock-keys button').nth(sym));
  // Solved: the lock stays a moment, then closes by itself (a slow browser may miss the moment).
  await page.waitForFunction(
    () => {
      const f = (window.__dino?.state as () => CtlGame)().field;
      return f ? f.puzzle.solved : true;
    },
    null,
    { timeout: 120_000 },
  );
  await expect(page.locator('.hud-message')).toContainText('cage is open');
  await shot(page, 'controls-06-cage-open');
  // A solved lock closes by itself after a short look.
  await expect(page.locator('.field-puzzle')).toBeHidden({ timeout: 15_000 });

  expect(errors).toEqual([]);
});
