import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, teleport } from './helpers';

/**
 * The explorer's look (a detail, not tagged): arms that swing, a face, a boy or a girl with
 * braids, the jacket's colour chosen in the camp's shop, and a crouch when catching.
 */
interface LookGame {
  outfit: { kind: string; jacket: string };
}
interface HeroSim {
  hero: { x: number; z: number; angle: number };
}

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => LookGame)());

/** The camera looks at the hero's face: the hero turned round. */
async function faceCamera(page: Page) {
  const h = await page.evaluate(() => (window.__dino?.sim as () => HeroSim)().hero);
  await teleport(page, h.x, h.z, h.angle, 300);
  await page.evaluate(() => {
    (window.__dino?.dispatch as (a: unknown) => void)({ type: 'note', message: null });
  });
}

test('the explorer: boy or girl, a jacket colour, arms and a face', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await openGame(page);
  const h = await page.evaluate(() => (window.__dino?.sim as () => HeroSim)().hero);
  await teleport(page, h.x, h.z, h.angle, 1500);
  await page.locator('.world-canvas canvas').click();
  await page.keyboard.press('KeyV');
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(800);
  await shot(page, 'heroLook-1-boy');

  // In the camp's shop: a girl in a blue jacket.
  await page.evaluate(() => {
    (window.__dino?.dispatch as (a: unknown) => void)({ type: 'enterCity', tab: 'shop' });
  });
  await page.locator('.look-kind[data-kind="girl"]').click();
  await page.locator('.look-jacket').nth(2).click();
  expect((await game(page)).outfit.kind).toBe('girl');
  expect((await game(page)).outfit.jacket).toBe('#4a8fd8');
  await page.locator('.hero-look').scrollIntoViewIfNeeded();
  await shot(page, 'heroLook-2-shop');
  await page.evaluate(() => {
    (window.__dino?.dispatch as (a: unknown) => void)({ type: 'leaveCity' });
  });
  await faceCamera(page);
  await page.locator('.world-canvas canvas').click();
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await shot(page, 'heroLook-3-girl-walks');
  await page.keyboard.up('KeyW');
  expect(errors).toEqual([]);
});

test('the explorers from the front: faces, braids and jackets', async ({ page }) => {
  // The explorer showcase: boy and girl, jackets, a hunter who aims.
  await page.goto('/?look=hero');
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForTimeout(4000);
  await shot(page, 'heroLook-4-front');
});
