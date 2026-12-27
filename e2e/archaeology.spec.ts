import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, teleport } from './helpers';

interface Site {
  id: number;
  x: number;
  z: number;
  biome: string;
  tier: number;
  finds: string[];
}

interface Board {
  kind: string;
  size: number;
  layers: number[];
  rock: boolean[];
  finds: { id: string; cells: number[]; broken: boolean }[];
  strength: number;
}

interface ArchGame {
  arch: {
    sites: Site[];
    digs: number;
    found: Record<string, true>;
    broken: number;
    tools: boolean;
    museum: { inside: boolean };
  };
  field: { puzzle: { board: Board; solved: boolean } } | null;
}

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => ArchGame)());

interface Spot {
  x: number;
  z: number;
}
interface MuseumDebug {
  plan: { tools: Spot; exit: Spot };
  walker: Spot;
}
const museum = (page: Page) => page.evaluate(() => (window.__dino?.museum as () => MuseumDebug)());
const museumTo = (page: Page, x: number, z: number) =>
  page.evaluate(
    ([px, pz]) => {
      (window.__dino?.museumTo as (x: number, z: number) => void)(px, pz);
    },
    [x, z] as const,
  );

/** In at the museum door, the shovel and the brush from the table, and out again. */
async function fetchTools(page: Page) {
  const door = await page.evaluate(
    () => (window.__dino?.world as { landmarks: { museum: { door: Spot } } }).landmarks.museum.door,
  );
  await teleport(page, door.x, door.z, 0);
  await expect(page.locator('.hud-prompt')).toBeVisible({ timeout: 5000 });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.museum-view')).toBeVisible();
  await expect.poll(async () => (await game(page)).arch.museum.inside).toBe(true);
  await expect
    .poll(() => page.evaluate(() => typeof window.__dino?.museum === 'function'))
    .toBe(true);
  const { plan } = await museum(page);
  await museumTo(page, plan.tools.x + 1, plan.tools.z);
  await expect(page.locator('.museum-prompt')).toBeVisible();
  await shot(page, 'museum-tools');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await game(page)).arch.tools).toBe(true);
  await museumTo(page, plan.exit.x, plan.exit.z + 0.5);
  await expect(page.locator('.museum-prompt')).toBeVisible();
  const before = await page.evaluate(() => (window.__dino?.sim as () => { time: number })().time);
  await page.waitForTimeout(1500);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.museum-view')).toHaveCount(0);
  expect((await game(page)).arch.museum.inside).toBe(false);
  // Time went on in the valley while the hero was inside.
  const after = await page.evaluate(() => (window.__dino?.sim as () => { time: number })().time);
  expect(after - before).toBeGreaterThan(1);
}

/**
 * Archaeology: four dig sites are open; E at one opens the dig; a careful digger (brush on the
 * finds, shovel elsewhere) gets the find whole; the site closes and a new one opens elsewhere.
 */
test('a dig: four sites, E opens one, careful digging finds it whole @critical', async ({
  page,
}) => {
  const errors = await openGame(page);
  await expect.poll(async () => (await game(page)).arch.sites.length).toBe(4);
  const first = await game(page);
  const site = first.arch.sites.find((s) => s.tier === 1) ?? first.arch.sites[0];
  if (!site) throw new Error('no dig site');

  // The big map shows the sites.
  await page.keyboard.press('KeyM');
  await expect(page.locator('.legend-toggle[data-group="dig"]')).toBeVisible();
  await page.keyboard.press('KeyM');

  // No tools yet: they wait in the old museum.
  await teleport(page, site.x, site.z - 2.2, 0);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.field-puzzle .dig')).toHaveCount(0);
  await fetchTools(page);

  await teleport(page, site.x, site.z - 2.2, 0);
  await shot(page, 'dig-site');
  await page.keyboard.press('KeyE');
  const dig = page.locator('.field-puzzle .dig');
  await expect(dig).toBeVisible();
  const board = (await game(page)).field?.puzzle.board;
  if (board?.kind !== 'dig') throw new Error('no dig board');
  expect(board.finds.length).toBe(site.finds.length);

  const under = new Set(board.finds.flatMap((f) => f.cells));
  const tool = async (t: 'brush' | 'shovel') => {
    const button = dig.locator(`.dig-tool[data-tool="${t}"]`);
    if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  };
  const clear = async (i: number) => {
    for (let k = 0; k < 4; k++) {
      const now = (await game(page)).field?.puzzle.board;
      if (!now || (now.layers[i] ?? 0) === 0) return;
      await dig.locator(`.dig-cell[data-cell="${i}"]`).click();
    }
  };
  // First the earth around the finds (with the shovel), then the finds with the brush.
  await tool('shovel');
  const near = [...Array(board.size * board.size).keys()].filter((i) => !under.has(i));
  for (const i of near.slice(0, 6)) await clear(i);
  await expect(dig.locator('.dig-open').first()).toBeVisible();
  await shot(page, 'dig-board');
  await tool('brush');
  for (const i of under) await clear(i);

  await expect(dig.locator('.dig-result li[data-find]')).toHaveCount(site.finds.length);
  await shot(page, 'dig-done');
  const after = await game(page);
  expect(after.arch.broken).toBe(0);
  for (const f of site.finds) expect(after.arch.found[f]).toBe(true);
  expect(after.arch.digs).toBe(1);

  // Closing the window: a new site opens, not in the same land.
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await game(page)).arch.sites.length).toBe(4);
  const now = await game(page);
  expect(now.arch.sites.some((s) => s.id === site.id)).toBe(false);
  expect(now.arch.sites.at(-1)?.biome).not.toBe(site.biome);
  expect(errors).toEqual([]);
});

/** The shovel on a find breaks it for good: it is gone and the site closes. */
test('a shovel stroke on a find breaks it', async ({ page }) => {
  await openGame(page);
  await expect.poll(async () => (await game(page)).arch.sites.length).toBe(4);
  const site = (await game(page)).arch.sites[0];
  if (!site) throw new Error('no dig site');
  await page.evaluate(() => {
    const s = (window.__dino?.state as () => ArchGame)();
    (window.__dino?.give as (p: object) => void)({ arch: { ...s.arch, tools: true } });
  });
  await teleport(page, site.x, site.z - 2.2, 0);
  await page.keyboard.press('KeyE');
  const dig = page.locator('.field-puzzle .dig');
  await expect(dig).toBeVisible();
  const board = (await game(page)).field?.puzzle.board;
  const cell = board?.finds[0]?.cells[0] ?? 0;
  await dig.locator('.dig-tool[data-tool="shovel"]').click();
  // One stroke takes two layers: one or two strokes reach it.
  const target = dig.locator(`.dig-cell[data-cell="${cell}"]`);
  await target.click();
  if (await target.isEnabled()) await target.click();
  await expect(dig.locator('.dig-broken').first()).toBeVisible();
  await shot(page, 'dig-broken');
  expect((await game(page)).arch.broken).toBeGreaterThan(0);
});
