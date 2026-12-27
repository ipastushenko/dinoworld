import { expect, test, type Page } from '@playwright/test';

import { landmarks, openGame, shot, state, teleport, waitForChunks, type Vec2 } from './helpers';

interface Appear {
  kind: 'chunk' | 'detail';
  d: number;
}
interface Reach {
  view: number;
  fly: number;
  detail: number;
}

const appeared = (page: Page) =>
  page.evaluate(() => [...(window.__dino?.appeared as () => Appear[])()]);
const reach = (page: Page) => page.evaluate(() => (window.__dino?.reach as () => Reach)());
const hold = (page: Page, input: object | null) =>
  page.evaluate((i) => {
    (window.__dino?.hold as (x: object | null) => void)(i);
  }, input);
const dispatch = (page: Page, action: object) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: object) => void)(a);
  }, action);
const give = (page: Page, patch: object) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: object) => void)(p);
  }, patch);

/**
 * Small things melt away before the edge where they come (`detail`), so the chunk that gets
 * them may come a little closer than that while the hero runs (a couple of chunks per frame).
 */
const DETAIL_SLACK = 25;

/** Nothing may come into sight closer than where the fog already hides it. */
function check(log: Appear[], view: number, detail: number, what: string) {
  const chunks = log.filter((a) => a.kind === 'chunk');
  const details = log.filter((a) => a.kind === 'detail');
  const near = (list: Appear[]) => Math.round(Math.min(...list.map((a) => a.d), Infinity));
  console.log(
    `${what}: ${chunks.length} chunks came into sight (nearest ${near(chunks)} m, view ${view}), ` +
      `${details.length} got small things (nearest ${near(details)} m, detail ${Math.round(detail)})`,
  );
  expect(chunks.length + details.length).toBeGreaterThan(0);
  // A chunk comes at the edge of the view (while flying fast a few metres inside it): always
  // beyond where the fog hides 90% (the detail edge).
  for (const a of chunks)
    expect(a.d, `${what}: a chunk came in at ${a.d} m`).toBeGreaterThan(
      Math.min(view - 10, detail),
    );
  for (const a of details)
    expect(a.d, `${what}: small things came in at ${a.d} m`).toBeGreaterThan(detail - DETAIL_SLACK);
}

for (const quality of ['ultra', 'high', 'low'] as const) {
  test(`nothing comes into sight closer than the fog hides it (${quality})`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page, { quality });
    const marks = (await landmarks(page)) as unknown as {
      farm: Vec2 & { rect: { maxZ: number } };
    };
    const r = await reach(page);

    // On foot: a run of about 150 m.
    const start = { x: marks.farm.x + 40, z: marks.farm.rect.maxZ + 30 };
    await teleport(page, start.x, start.z, Math.PI / 2, 600);
    await waitForChunks(page);
    await page.waitForTimeout(1500);
    await teleport(page, start.x, start.z, Math.PI / 2, 200);
    await hold(page, { forward: 1, run: true });
    await page.waitForTimeout(14_000);
    await hold(page, null);
    await shot(page, `nopopin-${quality}-walk`);
    check(await appeared(page), r.view, r.detail, `${quality} on foot`);

    // Flying (the world is seen farther from the sky).
    await give(page, {
      coins: 999,
      planks: 999,
      metal: 999,
      farm: { ...((await state(page)) as unknown as { farm: object }).farm, stars: 2 },
    });
    await dispatch(page, { type: 'build', kind: 'penMeat', i: 2, j: 2, rot: 0 });
    await dispatch(page, { type: 'caught', species: 'quetzal', color: 'normal', baby: false });
    await page.waitForTimeout(500);
    await teleport(page, start.x, start.z, Math.PI / 2, 600);
    await waitForChunks(page);
    await page.keyboard.press('KeyR');
    await expect(page.locator('.riding')).toBeVisible();
    await hold(page, { forward: 1 });
    // Up in the sky: the view grows (built ahead, hidden), then fly on.
    await page.waitForTimeout(6000);
    await page.evaluate(() => {
      (window.__dino?.appeared as () => Appear[])().length = 0;
    });
    await hold(page, { forward: 1, run: true });
    await page.waitForTimeout(12_000);
    await hold(page, null);
    await shot(page, `nopopin-${quality}-fly`);
    check(await appeared(page), r.fly, r.detail, `${quality} flying`);
    expect(errors).toEqual([]);
  });
}
