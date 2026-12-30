import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, teleport } from './helpers';

/**
 * The big map (a detail, not tagged): M opens it; the fog lifts where the hero has walked; own
 * signs go on the map and on the compass; M closes it.
 */
interface MapGame {
  explored: string;
  mapSeen: Record<string, { kind: string }>;
  marks: { id: number; icon: string; x: number; z: number }[];
}
interface HeroSim {
  hero: { x: number; z: number; angle: number };
}

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => MapGame)());
const lifted = (explored: string) =>
  Array.from({ length: explored.length }, (_, i) => parseInt(explored.charAt(i), 16))
    .map((d) => d.toString(2).replace(/0/g, '').length)
    .reduce((a, b) => a + b, 0);

test('the big map: fog, signs and own marks', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await openGame(page);
  const start = await page.evaluate(() => (window.__dino?.sim as () => HeroSim)().hero);
  await expect.poll(async () => lifted((await game(page)).explored)).toBeGreaterThan(0);
  const before = lifted((await game(page)).explored);
  // A trip: the fog lifts there too.
  await teleport(page, start.x + 250, start.z + 150, start.angle, 1500);
  await expect.poll(async () => lifted((await game(page)).explored)).toBeGreaterThan(before);
  await teleport(page, start.x, start.z, start.angle, 1500);

  await page.locator('.world-canvas canvas').click();
  await page.keyboard.press('KeyM');
  const map = page.locator('.big-map');
  await expect(map).toBeVisible();
  await expect(map.locator('.big-map-legend li')).toHaveCount(14);
  await expect(map.locator('.big-map-explored')).toContainText('%');
  await page.waitForTimeout(600);
  await shot(page, 'bigMap-1');

  // Zoom out (2 → 4 m a dot), then put a star a little to the right of the middle.
  await map.locator('.zoom-out').click();
  await expect(map.locator('.big-map-canvas')).toHaveAttribute('data-zoom', '4');
  await map.locator('.mark-icon[data-icon="⭐"]').click();
  const box = await map.locator('.big-map-canvas').boundingBox();
  if (!box) throw new Error('no map');
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.5);
  await expect.poll(async () => (await game(page)).marks.length).toBe(1);
  const mark = (await game(page)).marks[0];
  expect(mark?.icon).toBe('⭐');
  // The map is mirrored like the minimap: east (−x) is to the right.
  expect(mark?.x ?? 0).toBeLessThan(start.x);
  await page.waitForTimeout(400);
  await shot(page, 'bigMap-2-mark');
  // A click on it takes it away; put it back for the compass.
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.5);
  await expect.poll(async () => (await game(page)).marks.length).toBe(0);
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.5);
  await expect.poll(async () => (await game(page)).marks.length).toBe(1);
  // Drag: the map moves, no new mark.
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.4, { steps: 6 });
  await page.mouse.up();
  expect((await game(page)).marks).toHaveLength(1);
  // The legend switches signs off: own marks hidden, and the choice is kept.
  const marksToggle = map.locator('.legend-toggle[data-group="mark"]');
  await expect(marksToggle).toHaveAttribute('aria-pressed', 'true');
  await marksToggle.click();
  await expect(marksToggle).toHaveAttribute('aria-pressed', 'false');
  await shot(page, 'bigMap-2b-marks-hidden');

  await page.keyboard.press('KeyM');
  await expect(map).toBeHidden();
  await page.keyboard.press('KeyM');
  await expect(map.locator('h2')).toContainText('Big map');
  await expect(marksToggle).toHaveAttribute('aria-pressed', 'false');
  await marksToggle.click();
  await expect(marksToggle).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(map).toBeHidden();
  await shot(page, 'bigMap-3-compass');
  expect(errors).toEqual([]);
});

test('the big map has no end: far trips open the far zooms', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await openGame(page);
  await page.locator('.world-canvas canvas').click();
  const zoomOutAll = async () => {
    const map = page.locator('.big-map');
    for (let k = 0; k < 8; k++) await map.locator('.zoom-out').click();
    return map.locator('.big-map-canvas').getAttribute('data-zoom');
  };
  // Little explored: the farthest zoom is 8 m a dot.
  await page.keyboard.press('KeyM');
  expect(await zoomOutAll()).toBe('8');
  await page.keyboard.press('Escape');
  // A long trip to the west, past the block around home (2.5 km): the fog lifts all the way.
  await page.evaluate(() => {
    const dispatch = window.__dino?.dispatch as (a: unknown) => void;
    for (let x = 0; x <= 6000; x += 100) dispatch({ type: 'explore', at: { x, z: 300 }, seen: [] });
  });
  const far = await page.evaluate(() =>
    Object.keys((window.__dino?.state as () => { exploredFar: object })().exploredFar),
  );
  expect(far.length).toBeGreaterThan(0);
  await page.keyboard.press('KeyM');
  expect(await zoomOutAll()).toBe('32');
  await page.waitForTimeout(600);
  await shot(page, 'bigMap-4-far');
  expect(errors).toEqual([]);
});
