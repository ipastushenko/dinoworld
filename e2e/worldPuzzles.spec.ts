import { expect, test, type Page } from '@playwright/test';

import { facing, openGame, shot, sim, skipTime, state, teleport, type Vec2 } from './helpers';
import { solution, type Board } from './solvers';

interface Site extends Vec2 {
  id: string;
  kind: 'stones' | 'bones' | 'camp' | 'nest';
  angle: number;
}

interface PlaceGame {
  field: { puzzle: { board: Board; solved: boolean } } | null;
  solvedPlaces: Record<string, true>;
  skeletons: Record<string, true>;
  hint: string | null;
  metal: number;
  planks: number;
  eggs: unknown[];
}

const game = (page: Page) => state(page) as unknown as Promise<PlaceGame>;

/** The nearest mystery place of each kind. */
const sites = (page: Page) =>
  page.evaluate(() => {
    const w = window.__dino?.world as { mysteries: () => Site[] };
    const near: Partial<Record<Site['kind'], Site>> = {};
    for (const m of w.mysteries()) {
      const best = near[m.kind];
      if (!best || Math.hypot(m.x, m.z) < Math.hypot(best.x, best.z)) near[m.kind] = m;
    }
    return near;
  });

const CELLS: Record<string, string> = {
  riddle: '.riddle-option',
  stars: '.stars-sky .star',
  bones: '.bones-grid button',
  oddEgg: '.odd-eggs button',
};

/** Walks up to a place (a look from outside first), presses E and returns its puzzle. */
async function visit(page: Page, site: Site, name: string) {
  const from = { x: site.x + Math.sin(site.angle) * 13, z: site.z + Math.cos(site.angle) * 13 };
  await teleport(page, from.x, from.z, facing(from, site), 2500);
  await shot(page, `places-${name}-1-look`);
  const at = { x: site.x + Math.sin(site.angle) * 1.2, z: site.z + Math.cos(site.angle) * 1.2 };
  await teleport(page, at.x, at.z, facing(at, site), 800);
  await expect(page.locator('.hud-prompt')).toContainText(/E/, { timeout: 5000 });
  // The keys go to the game again (not to the last puzzle's button).
  await page.locator('.world-canvas canvas').click();
  await page.keyboard.press('KeyE');
  // A diary page lying in the place comes first: the next E is for the place.
  await page.waitForTimeout(400);
  if (site.kind !== 'camp' && (await page.locator('.field-puzzle').count()) === 0)
    await page.keyboard.press('KeyE');
  // The key is handled on the game's next frame: wait for the puzzle to be there.
  if (site.kind !== 'camp')
    await expect.poll(async () => (await game(page)).field !== null, { timeout: 5000 }).toBe(true);
}

/** Presses the answer on the screen, round by round, then closes the puzzle. */
async function solveOnScreen(page: Page, name: string) {
  await expect(page.locator('.field-puzzle')).toBeVisible();
  await shot(page, `places-${name}-2-puzzle`);
  for (let round = 0; round < 6; round++) {
    const field = (await game(page)).field;
    if (!field || field.puzzle.solved) break;
    const { board } = field.puzzle;
    for (const index of solution(board))
      await page
        .locator(CELLS[board.kind] ?? '')
        .nth(index)
        .click();
    await page.waitForTimeout(150);
  }
  await expect.poll(async () => (await game(page)).field?.puzzle.solved ?? true).toBe(true);
  await shot(page, `places-${name}-3-solved`);
  await page.getByRole('button', { name: /Done/ }).click({ timeout: 5000 });
  await expect(page.locator('.field-overlay')).toBeHidden({ timeout: 20_000 });
}

test(
  'mystery places: the stones’ riddle and stars, the odd egg and the camp’s stash; the bones only to look at',
  { tag: '@critical' },
  async ({ page }) => {
    test.setTimeout(300_000);
    const errors = await openGame(page);
    const near = await sites(page);
    console.log(
      Object.values(near)
        .map((s) => `${s.kind} ${s.id}`)
        .join(', '),
    );

    if (near.stones) {
      await visit(page, near.stones, 'stones');
      expect((await game(page)).field?.puzzle.board.kind).toBe('riddle');
      await solveOnScreen(page, 'stones');
      expect((await game(page)).hint).not.toBeNull();
      // At night the same stones show a dinosaur in the stars.
      const t = (await sim(page)).time;
      const hour = (8 + (t / 600) * 24) % 24;
      await skipTime(page, (((23 - hour + 24) % 24) * 600) / 24);
      await page.waitForTimeout(1000);
      const eggs = (await game(page)).eggs.length;
      await visit(page, near.stones, 'stars');
      expect((await game(page)).field?.puzzle.board.kind).toBe('stars');
      await solveOnScreen(page, 'stars');
      expect((await game(page)).eggs.length).toBe(eggs + 1);
      // Back to the day for the rest.
      await skipTime(page, (10 * 600) / 24);
    }
    if (near.bones) {
      // The giant bones are only to look at now (digs open there): E opens nothing.
      const b = near.bones;
      const from = { x: b.x + Math.sin(b.angle) * 13, z: b.z + Math.cos(b.angle) * 13 };
      await teleport(page, from.x, from.z, facing(from, b), 2500);
      await shot(page, 'places-bones-1-look');
      await page.locator('.world-canvas canvas').click();
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(400);
      expect((await game(page)).field).toBeNull();
    }
    if (near.nest) {
      const eggs = (await game(page)).eggs.length;
      await visit(page, near.nest, 'nest');
      await solveOnScreen(page, 'nest');
      expect((await game(page)).eggs.length).toBe(eggs + 1);
    }
    if (near.camp) {
      const before = await game(page);
      await visit(page, near.camp, 'camp');
      await page.waitForTimeout(500);
      const after = await game(page);
      expect(after.metal).toBeGreaterThan(before.metal);
      expect(after.planks).toBe(before.planks + 3);
      await shot(page, 'places-camp-2-stash');
    }
    expect(Object.keys((await game(page)).solvedPlaces).length).toBeGreaterThanOrEqual(3);
    expect(errors).toEqual([]);
  },
);
