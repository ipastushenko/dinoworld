import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, teleport } from './helpers';

/**
 * Photo hunting (a detail, not tagged): P looks through the camera, P again takes the photo
 * of the dinosaur in the middle; it goes to the album in the backpack and puts the kind in the
 * Dinopedia as "seen".
 */
interface HeroSim {
  hero: { x: number; z: number; angle: number };
}
interface PhotoGame {
  photos: { id: number; species: string | null; sleep: boolean }[];
  seen: Record<string, boolean>;
  message: { key: string } | null;
}

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => PhotoGame)());

async function place(page: Page, species: string, ahead: number) {
  await page.evaluate(
    ({ species, ahead }) => {
      const d = window.__dino;
      const { x, z, angle } = (d?.sim as () => HeroSim)().hero;
      const spot = {
        id: `p/${species}`,
        species,
        color: 'normal',
        baby: false,
        x: x + Math.sin(angle) * ahead,
        z: z + Math.cos(angle) * ahead,
      };
      (d?.placeDino as (spot: unknown, extra: unknown) => void)(spot, {
        angle: angle + Math.PI / 2,
        mode: 'sleep',
        sleepiness: 10,
        until: 1e9,
        nextThink: 1e9,
      });
    },
    { species, ahead },
  );
}

test('photo hunting: a sleeping dinosaur in the album and in the Dinopedia', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await openGame(page);
  const hero = await page.evaluate(() => (window.__dino?.sim as () => HeroSim)().hero);
  await teleport(page, hero.x, hero.z, hero.angle, 1500);
  await page.evaluate(() => {
    (window.__dino?.clearWild as () => void)();
  });
  await place(page, 'triceratops', 11);
  await page.waitForTimeout(1000);

  // P: the viewfinder, zoomed in.
  await page.locator('.world-canvas canvas').click();
  await page.keyboard.press('KeyP');
  await expect(page.locator('.photo-frame')).toBeVisible();
  await page.waitForTimeout(900);
  await shot(page, 'photos-1-frame');
  // Escape puts the camera away, P opens it again, and P takes the picture.
  await page.keyboard.press('Escape');
  await expect(page.locator('.photo-frame')).toBeHidden();
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(900);
  await page.keyboard.press('KeyP');
  await expect.poll(async () => (await game(page)).photos.length).toBe(1);
  const g = await game(page);
  expect(g.photos[0]).toMatchObject({ species: 'triceratops', sleep: true });
  expect(g.seen.triceratops).toBe(true);
  expect(g.message?.key).toBe('msg.photo.seen');
  await expect(page.locator('.photo-frame')).toBeHidden();

  // The album in the journal: the small picture, then the big one.
  await page.locator('button.inventory').click();
  await page.locator('.journal-tabs [data-tab="photos"]').click();
  await expect(page.locator('.backpack .album-count')).toContainText('1 of 36');
  const thumb = page.locator('.backpack .album-photo[data-species="triceratops"] img');
  await expect(thumb).toBeVisible();
  await thumb.scrollIntoViewIfNeeded();
  await shot(page, 'photos-2-album');
  await page.locator('.backpack .album-photo').first().click();
  await expect(page.locator('.backpack .album-open img')).toBeVisible();
  await expect(page.locator('.backpack .album-caption')).toContainText('Triceratops');
  await page.locator('.backpack .album-open').scrollIntoViewIfNeeded();
  await shot(page, 'photos-3-big');
  // The picture is a real photo: not one colour.
  const colours = await page.locator('.backpack .album-open img').evaluate((img) => {
    const c = document.createElement('canvas');
    c.width = 40;
    c.height = 25;
    const ctx = c.getContext('2d');
    if (!ctx || !(img instanceof HTMLImageElement)) return 0;
    ctx.drawImage(img, 0, 0, 40, 25);
    const data = ctx.getImageData(0, 0, 40, 25).data;
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4)
      seen.add(
        ((data[i] ?? 0) >> 4) * 256 + ((data[i + 1] ?? 0) >> 4) * 16 + ((data[i + 2] ?? 0) >> 4),
      );
    return seen.size;
  });
  expect(colours).toBeGreaterThan(20);
  await page.keyboard.press('Escape');
  await expect(page.locator('.journal')).toHaveCount(0);

  // The Dinopedia: its picture and name, marked "seen", before it is caught.
  await page.evaluate(() => {
    (window.__dino?.dispatch as (a: unknown) => void)({ type: 'enterCity' });
  });
  await page.locator('.tents button', { hasText: 'Dinopedia' }).click();
  const card = page.locator('.pedia .card[data-species="triceratops"]');
  await expect(card).toHaveClass(/seen/);
  await expect(card.locator('.seen-line')).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  await shot(page, 'photos-4-pedia');
  expect(errors).toEqual([]);
});
