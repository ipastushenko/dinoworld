import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, teleport } from './helpers';

/**
 * The neighbours of the dinosaurs (a visual detail, not tagged): a giant crocodile, a sea
 * turtle, a furry little mammal, a giant amphibian, the devil frog and a venomous lizard. Each
 * stands in front of the hero; the Dinopedia tells that they are not dinosaurs.
 */
const NEIGHBOURS = ['deinosuchus', 'repenomamus', 'koolasuchus', 'beelzebufo', 'estesia'] as const;

interface HeroSim {
  hero: { x: number; z: number; angle: number };
}

async function place(page: Page, species: string, ahead: number, side: number) {
  await page.evaluate(
    ({ species, ahead, side }) => {
      const d = window.__dino;
      const { x, z, angle } = (d?.sim as () => HeroSim)().hero;
      const spot = {
        id: `n/${species}`,
        species,
        color: 'normal',
        baby: false,
        x: x + Math.sin(angle) * ahead + Math.cos(angle) * side,
        z: z + Math.cos(angle) * ahead - Math.sin(angle) * side,
      };
      (d?.placeDino as (spot: unknown, extra: unknown) => void)(spot, {
        angle: angle + Math.PI / 2,
        mode: 'idle',
        until: 1e9,
        nextThink: 1e9,
      });
    },
    { species, ahead, side },
  );
}

test('neighbours of the dinosaurs: in the valley and in the Dinopedia', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await openGame(page);
  const hero = await page.evaluate(() => (window.__dino?.sim as () => HeroSim)().hero);
  await teleport(page, hero.x, hero.z, hero.angle, 1500);
  await page.evaluate(() => {
    (window.__dino?.clearWild as () => void)();
  });
  for (const [i, s] of NEIGHBOURS.entries()) await place(page, s, 7 + (i % 2) * 3, (i - 2) * 2.6);
  await page.waitForTimeout(1500);
  await shot(page, 'neighbours-valley');

  // All of them (and a turtle) in the Dinopedia: each card says it is not a dinosaur.
  await page.evaluate((list) => {
    const pedia = Object.fromEntries([...list, 'archelon', 'ptero'].map((s) => [s, ['normal']]));
    (window.__dino?.give as (p: unknown) => void)({ dinopedia: pedia });
    (window.__dino?.dispatch as (a: unknown) => void)({ type: 'enterCity' });
  }, NEIGHBOURS);
  await page.locator('.tents button', { hasText: 'Dinopedia' }).click();
  await expect(page.locator('.pedia .not-dino')).toHaveCount(NEIGHBOURS.length + 2);
  await expect(page.locator('.pedia')).toContainText('Neighbours of the dinosaurs');
  await expect(page.locator('.pedia')).toContainText('Archelon');
  await page.locator('.pedia .not-dino').first().scrollIntoViewIfNeeded();
  await shot(page, 'neighbours-dinopedia');
  expect(errors).toEqual([]);
});
