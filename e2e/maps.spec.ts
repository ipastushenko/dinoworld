import { expect, test, type Page } from '@playwright/test';

import { facing, openGame, setLanguage, shot, state, teleport, type Vec2 } from './helpers';

/** The stations and labs around home, nearest first (where Tom's maps hang). */
const roomsNearHome = (page: Page) =>
  page.evaluate(() => {
    const w = window.__dino?.world as {
      chunk: (cx: number, cz: number) => { buildings: (Vec2 & { id: string; kind: string })[] };
    };
    const mapOf = window.__dino?.mapOf as (b: unknown) => (Vec2 & { wallX: number }) | null;
    const found: (Vec2 & { wallX: number })[] = [];
    for (let cx = -8; cx <= 8; cx++) {
      for (let cz = -8; cz <= 8; cz++) {
        for (const b of w.chunk(cx, cz).buildings) {
          const m = b.kind === 'house' ? null : mapOf(b);
          if (m) found.push(m);
        }
      }
    }
    return found.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  });

test("Tom's maps: read one on a station wall, find it in the backpack in three languages", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = await openGame(page);
  const rooms = await roomsNearHome(page);
  expect(rooms.length).toBeGreaterThan(0);
  const spot = rooms[0]!;
  await teleport(page, spot.x, spot.z, facing(spot, { x: spot.wallX, z: spot.z }), 2500);
  await expect(page.locator('.hud-prompt')).toContainText('🗺️', { timeout: 30_000 });
  await shot(page, 'map-on-wall');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.hud-message')).toContainText('1 of 24');
  const maps = ((await state(page)) as unknown as { maps: Record<number, string> }).maps;
  expect(Object.keys(maps)).toEqual(['1']);

  const texts: string[] = [];
  for (const label of ['English', 'Русский', 'Srpski']) {
    await setLanguage(page, label);
    await page.locator('button.inventory').click();
    await page.locator('.journal-tabs [data-tab="books"]').click();
    await page.locator('.backpack .map-notes summary').click();
    await expect(page.locator('.backpack .map-list dt')).toHaveCount(1);
    texts.push(await page.locator('.backpack .map-list dd').innerText());
    await page.keyboard.press('Escape');
    await expect(page.locator('.backpack')).toHaveCount(0);
  }
  expect(new Set(texts).size).toBe(3);
  expect(texts[1]).toMatch(/[а-я]/);
  expect(errors).toEqual([]);
});
