import { expect, test, type Page } from '@playwright/test';

import {
  facing,
  openGame,
  shot,
  skipTime,
  state,
  teleport,
  waitForChunks,
  type Vec2,
} from './helpers';
import { solution, type Board } from './solvers';

interface Lab extends Vec2 {
  id: string;
  biome: string;
  puzzle: string;
}
interface Flask extends Vec2 {
  id: string;
}
interface LabGame {
  field: { puzzle: { board: Board; solved: boolean } } | null;
  flasks: Record<string, true>;
  dinos: { species: string }[];
  dinopedia: Record<string, string[]>;
}

const game = (page: Page) => state(page) as unknown as Promise<LabGame>;

/** The lost labs of the world, nearest home first, with each flask and the building's door. */
const labs = (page: Page) =>
  page.evaluate(() => {
    const w = window.__dino?.world as {
      labs: () => Lab[];
      chunk: (
        cx: number,
        cz: number,
      ) => {
        flasks: Flask[];
        buildings: (Vec2 & { id: string; d: number; doorSide: number; floor: number })[];
      };
    };
    return w
      .labs()
      .map((lab) => {
        const c = w.chunk(Math.floor(lab.x / 64), Math.floor(lab.z / 64));
        const b = c.buildings.find((x) => x.id === `lab:${lab.id}`);
        const flask = c.flasks.find((f) => f.id === `lab:${lab.id}/f`);
        return { lab, flask, door: b ? { x: b.x, z: b.z + (b.doorSide * b.d) / 2 } : null };
      })
      .sort((a, b) => Math.hypot(a.lab.x, a.lab.z) - Math.hypot(b.lab.x, b.lab.z));
  });

const cellsOf = (page: Page, kind: string) =>
  page.locator(kind === 'wires' ? '.field-puzzle .wire-cell' : '.field-puzzle .p-grid button');

test(
  'a lost lab: debris, darts and a flask whose puzzle wakes a rare dinosaur',
  {
    tag: '@critical',
  },
  async ({ page }) => {
    test.setTimeout(300_000);
    const errors = await openGame(page);
    const all = await labs(page);
    console.log(all.map((l) => `${l.lab.biome}:${l.lab.puzzle}`).join(' '));
    expect(all.length).toBeGreaterThanOrEqual(3);
    // The nearest lab whose puzzle is solved by clicks alone (the DNA one needs "Check"
    // presses; it has its own test in lab.spec) and that the test's solver can work out (a hard
    // sliding puzzle has too many states to search them all).
    const first = all.find(
      (l) => l.lab.puzzle !== 'dna' && l.lab.puzzle !== 'slide' && l.flask && l.door,
    );
    if (!first?.flask || !first.door) throw new Error('no lab');
    const { lab, flask, door } = first;

    // Outside, by the door: the lab and the hole in its back wall.
    const away = Math.hypot(door.x - lab.x, door.z - lab.z) || 1;
    const out = {
      x: door.x + ((door.x - lab.x) / away) * 9,
      z: door.z + ((door.z - lab.z) / away) * 9,
    };
    await teleport(page, out.x, out.z, facing(out, lab), 500);
    await waitForChunks(page);
    await page.waitForTimeout(1500);
    await shot(page, 'lab-01-outside');

    // At the flask: E opens its hard puzzle.
    const toFlask = facing(lab, flask);
    const at = { x: flask.x - Math.sin(toFlask) * 1.3, z: flask.z - Math.cos(toFlask) * 1.3 };
    // A look from the side first, so the hero does not hide the flask.
    const side = toFlask + 1.1;
    const look = { x: flask.x - Math.sin(side) * 2.6, z: flask.z - Math.cos(side) * 2.6 };
    await teleport(page, look.x, look.z, side, 1500);
    await shot(page, 'lab-02-flask');
    await teleport(page, at.x, at.z, toFlask, 800);
    await page.keyboard.press('KeyE');
    await expect(page.locator('.field-puzzle')).toBeVisible();
    await expect(page.locator('.field-puzzle h2')).toContainText('🧪');
    await shot(page, 'lab-03-puzzle');
    const board = (await game(page)).field?.puzzle.board;
    expect(board?.kind).toBe(lab.puzzle);
    if (!board) return;
    const before = await game(page);
    for (const index of solution(board)) await cellsOf(page, board.kind).nth(index).click();
    await expect.poll(async () => (await game(page)).field?.puzzle.solved ?? true).toBe(true);
    await page.getByRole('button', { name: /Done/ }).click({ timeout: 5000 });
    await expect(page.locator('.field-overlay')).toBeHidden({ timeout: 20_000 });

    const after = await game(page);
    expect(after.flasks[flask.id]).toBe(true);
    expect(after.dinos.length).toBe(before.dinos.length + 1);
    const baby = after.dinos.at(-1)?.species ?? '';
    expect(after.dinopedia[baby]?.length).toBeGreaterThan(0);
    await expect(page.locator('.hud-message')).toContainText('🧪');
    await shot(page, 'lab-04-opened');

    // The flask is empty now: no more puzzle.
    await page.locator('.world-canvas canvas').click();
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(500);
    await expect(page.locator('.field-puzzle')).toHaveCount(0);

    // The compass shows the lab, and at night the flask's green glow is gone.
    await teleport(page, out.x, out.z, facing(out, lab), 500);
    await skipTime(page, 13 * 25);
    await page.waitForTimeout(2000);
    await shot(page, 'lab-05-night');
    expect(errors).toEqual([]);
  },
);
