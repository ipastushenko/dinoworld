import { expect, test, type Page } from '@playwright/test';

import { findBuilding, openGame, shot, teleport, type Vec2 } from './helpers';

interface BuddyGame {
  buddy: number | null;
  sniff: (Vec2 & { what: string }) | null;
  veg: number;
  farmMenu: { kind: string; id?: number } | null;
  dinos: { id: number; species: string; meals: number; pen: number | null }[];
  message: { key: string } | null;
}

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => BuddyGame)());
const dispatch = (page: Page, action: Record<string, unknown>) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: unknown) => void)(a);
  }, action);
const give = (page: Page, patch: Record<string, unknown>) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: unknown) => void)(p);
  }, patch);

test(
  'a buddy: a baby comes along from its card, follows the hero, sniffs and eats',
  { tag: '@critical' },
  async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page);
    await give(page, { coins: 500, planks: 500, metal: 500, veg: 10 });
    await dispatch(page, { type: 'build', kind: 'penPlants', i: 2, j: 2, rot: 0 });
    await dispatch(page, { type: 'caught', species: 'triceratops', color: 'normal', baby: true });
    await dispatch(page, { type: 'seenNewKind' });
    const baby = (await game(page)).dinos.find((d) => d.species === 'triceratops');
    if (!baby) throw new Error('no baby');

    // Its card: "Take along".
    await dispatch(page, { type: 'farmMenu', menu: { kind: 'dino', id: baby.id } });
    await expect(page.locator('.farm-menu')).toBeVisible();
    await shot(page, 'buddy-1-card');
    await page.locator('.farm-menu button.buddy').click();
    await expect(page.locator('.farm-menu')).toBeHidden();
    expect((await game(page)).buddy).toBe(baby.id);

    // Out in the wild next to a ruin: it walks along and sniffs out a crate.
    const ruin = await findBuilding(page, 'house');
    if (!ruin) throw new Error('no ruin');
    const b = ruin.building;
    const far = { x: b.x + 30, z: b.z + 30 };
    await teleport(page, far.x, far.z, Math.atan2(b.x - far.x, b.z - far.z), 1500);
    // Walk forward a little: the buddy trots after the hero.
    await page.locator('.world-canvas canvas').click();
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(800);
    await shot(page, 'buddy-2-follows');
    await expect.poll(async () => (await game(page)).sniff, { timeout: 20_000 }).not.toBeNull();
    expect((await game(page)).message?.key).toBe('msg.buddy.sniff');
    await shot(page, 'buddy-3-sniff');

    // Turn round to it: E opens its card, and it eats a carrot.
    await page.waitForTimeout(500);
    await expect(page.locator('.hud-prompt')).toContainText(/friend|друг|prijatelj/, {
      timeout: 5000,
    });
    await page.keyboard.press('KeyE');
    await expect(page.locator('.farm-menu')).toBeVisible();
    const meals = baby.meals;
    await page.locator('.farm-menu button.feed-buddy').click();
    const fed = await game(page);
    expect(fed.dinos.find((d) => d.id === baby.id)?.meals).toBe(meals + 1);
    expect(fed.veg).toBe(9);
    await shot(page, 'buddy-4-fed');
    // Back to the farm.
    await page.locator('.farm-menu button.buddy').click();
    expect((await game(page)).buddy).toBeNull();
    expect(errors).toEqual([]);
  },
);
