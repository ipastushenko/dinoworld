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
/** To a spot in the rotunda or in a hall (each has its own frame). */
const museumTo = (page: Page, x: number, z: number, space = 'rotunda') =>
  page.evaluate(
    ([px, pz, ps]) => {
      (window.__dino?.museumTo as (x: number, z: number, a?: number, s?: string) => void)(
        px,
        pz,
        undefined,
        ps,
      );
    },
    [x, z, space] as const,
  );

/** In at the museum door, the shovel and the brush from the table, and out again. */
async function fetchTools(page: Page) {
  const { door, face } = await page.evaluate(
    () =>
      (window.__dino?.world as { landmarks: { museum: { door: Spot; face: Spot } } }).landmarks
        .museum,
  );
  // A step out from the door, facing it: the camera stays outside (in the vestibule behind the
  // hero it would take the hero in by itself).
  await teleport(page, door.x + face.x * 1.5, door.z + face.z * 1.5, Math.atan2(-face.x, -face.z));
  await expect(page.locator('.hud-prompt')).toBeVisible({ timeout: 5000 });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.museum-view')).toBeVisible();
  await expect.poll(async () => (await game(page)).arch.museum.inside).toBe(true);
  await expect
    .poll(() => page.evaluate(() => typeof window.__dino?.museum === 'function'), {
      timeout: 15_000,
    })
    .toBe(true);
  const { plan } = await museum(page);
  await museumTo(page, plan.tools.x + 1, plan.tools.z);
  // The skeletons of the museum are built on the way in: slower while other tests run.
  await expect(page.locator('.museum-prompt')).toBeVisible({ timeout: 15_000 });
  await shot(page, 'museum-tools');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await game(page)).arch.tools).toBe(true);
  await museumTo(page, plan.exit.x, plan.exit.z + 0.5);
  await expect(page.locator('.museum-prompt')).toBeVisible();
  const before = await page.evaluate(() => (window.__dino?.sim as () => { time: number })().time);
  await page.waitForTimeout(1500);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.museum-view')).toBeHidden();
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
  // From the start the dig says how many finds hide in its ground.
  await expect(dig.locator(`.dig-count[data-hidden="${site.finds.length}"]`)).toBeVisible();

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

/**
 * One of two finds dug out: it is named, the dig says one more hides in the ground, and after
 * walking away the find is already in the journal.
 */
test('a find dug out in the middle of a dig is named and already in the journal', async ({
  page,
}) => {
  const errors = await openGame(page);
  await expect.poll(async () => (await game(page)).arch.sites.length).toBe(4);
  const sites = (await game(page)).arch.sites;
  const site = [...sites].sort((a, b) => b.finds.length - a.finds.length)[0];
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
  const first = board?.finds[0];
  if (!board || !first) throw new Error('no dig board');
  const many = board.finds.length;
  await expect(dig.locator(`.dig-count[data-hidden="${many}"]`)).toBeVisible();
  for (const i of first.cells) {
    for (let k = 0; k < 4; k++) {
      const now = (await game(page)).field?.puzzle.board;
      if (!now || (now.layers[i] ?? 0) === 0) break;
      await dig.locator(`.dig-cell[data-cell="${i}"]`).click();
    }
  }
  expect((await game(page)).arch.found[first.id]).toBe(true);
  if (many > 1) {
    await expect(dig.locator('.dig-last-text.dig-out')).toBeVisible();
    await expect(dig.locator(`.dig-count[data-hidden="${many - 1}"]`)).toBeVisible();
    await expect(dig.locator('.dig-dug')).not.toBeEmpty();
    await expect(page.locator('.hud-message')).toContainText(String(many - 1));
  }
  await shot(page, 'dig-one-out');
  // Walking away from the dig, as the child did.
  await page.locator('.field-puzzle .row button').click();
  await expect(dig).toHaveCount(0);
  await page.keyboard.press('KeyJ');
  await page.locator('.journal-tabs [data-tab="finds"]').click();
  const book = page.locator('.finds-book');
  await expect(book).toBeVisible();
  const where = first.id.startsWith('bone:')
    ? book.locator(`.finds-skeletons li[data-species="${first.id.split(':')[1] ?? ''}"]`)
    : book.locator(`[data-find="${first.id}"]`);
  await expect(where).toBeVisible();
  await shot(page, 'dig-one-out-journal');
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

interface Stand extends Spot {
  species: string;
}

/** In the museum: at a pedestal E opens the skeleton; a bone dragged to its place stays. */
test('a skeleton: bones from the bag go onto their places at the pedestal @critical', async ({
  page,
}) => {
  const errors = await openGame(page);
  // Rich and lucky: the predators' hall repaired, a T-rex skull and ribs and a raptor's skull.
  await page.evaluate(() => {
    const s = (window.__dino?.state as () => ArchGame)();
    (window.__dino?.give as (p: object) => void)({
      arch: {
        ...s.arch,
        tools: true,
        found: {
          'bone:trex:skull': true,
          'bone:trex:ribs': true,
          'bone:raptor:skull': true,
          'fossil:ammonite': true,
        },
        museum: { ...s.arch.museum, open: ['entrance', 'predators'] },
      },
    });
  });
  const { door, face } = await page.evaluate(
    () =>
      (window.__dino?.world as { landmarks: { museum: { door: Spot; face: Spot } } }).landmarks
        .museum,
  );
  // A step out from the door, facing it: the camera stays outside (in the vestibule behind the
  // hero it would take the hero in by itself).
  await teleport(page, door.x + face.x * 1.5, door.z + face.z * 1.5, Math.atan2(-face.x, -face.z));
  await expect(page.locator('.hud-prompt')).toBeVisible({ timeout: 5000 });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.museum-view')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => typeof window.__dino?.museum === 'function'))
    .toBe(true);
  const stand = await page.evaluate(() => {
    const m = (window.__dino?.museum as () => { plan: { rooms: { pedestals: Stand[] }[] } })();
    return m.plan.rooms.flatMap((h) => h.pedestals).find((p) => p.species === 'trex');
  });
  if (!stand) throw new Error('no T-rex pedestal');
  await museumTo(page, stand.x, stand.z - 3.5, 'predators');
  await expect(page.locator('.museum-plaque')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('KeyE');
  const board = page.locator('.skeleton-board');
  await expect(board).toBeVisible();
  await expect(board.locator('.skeleton-bone')).toHaveCount(3);
  await shot(page, 'museum-skeleton-board');

  // A raptor's skull is not the T-rex's: a kind word, and it stays in the bag.
  await board.locator('[data-bone="bone:raptor:skull"]').click();
  await board.locator('[data-place="skull"]').click();
  await expect(board.locator('.skeleton-note.otherKind')).toBeVisible();
  // The ribs are not a skull.
  await board.locator('[data-bone="bone:trex:ribs"]').dragTo(board.locator('[data-place="skull"]'));
  await expect(board.locator('.skeleton-note.otherPlace')).toBeVisible();
  // Dragged onto the outline's skull: in place.
  await board
    .locator('[data-bone="bone:trex:skull"]')
    .dragTo(board.locator('.skeleton-part[data-part="skull"]'));
  await expect(board.locator('.skeleton-note.right')).toBeVisible();
  await expect(board.locator('.skeleton-bone')).toHaveCount(2);
  // The keyboard: the ribs chosen with the arrows, their place too, E puts them.
  await board.locator('[data-bone="bone:trex:ribs"]').click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('KeyE');
  await expect(board.locator('[data-place="ribs"]')).toBeDisabled();
  const placed = await page.evaluate(
    () =>
      (window.__dino?.state as () => { arch: { museum: { placed: Record<string, true> } } })().arch
        .museum.placed,
  );
  expect(Object.keys(placed).sort()).toEqual(['bone:trex:ribs', 'bone:trex:skull']);
  await shot(page, 'museum-skeleton-placed');
  await page.keyboard.press('Escape');
  await expect(board).toHaveCount(0);

  // The journal's Finds tab: the skeletons begun and the ammonite with its story.
  await page.keyboard.press('KeyJ');
  await page.locator('.journal-tabs [data-tab="finds"]').click();
  const book = page.locator('.finds-book');
  await expect(book).toBeVisible();
  await expect(book.locator('.finds-skeletons li')).toHaveCount(2);
  await expect(book.locator('[data-find="fossil:ammonite"] p')).not.toBeEmpty();
  await shot(page, 'journal-finds');
  expect(errors).toEqual([]);
});
