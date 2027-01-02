import { expect, test, type Page } from '@playwright/test';

import { facing, openGame, setLanguage, shot, state, teleport, type Vec2 } from './helpers';

interface PageSpot extends Vec2 {
  id: string;
}

/** The diary pages lying around home, nearest first, each with its building's door. */
const pagesNearHome = (page: Page) =>
  page.evaluate(() => {
    const w = window.__dino?.world as {
      chunk: (
        cx: number,
        cz: number,
      ) => {
        pages: PageSpot[];
        buildings: (Vec2 & { id: string; d: number; doorSide: number })[];
      };
    };
    const found: { page: PageSpot; door: Vec2 }[] = [];
    for (let cx = -4; cx <= 4; cx++) {
      for (let cz = -4; cz <= 4; cz++) {
        const c = w.chunk(cx, cz);
        for (const p of c.pages) {
          const b = c.buildings.find((x) => p.id.startsWith(`${x.id}/`));
          if (b) found.push({ page: p, door: { x: b.x, z: b.z + (b.doorSide * b.d) / 2 } });
        }
      }
    }
    return found.sort((a, b) => Math.hypot(a.page.x, a.page.z) - Math.hypot(b.page.x, b.page.z));
  });

const diary = async (page: Page) =>
  ((await state(page)) as unknown as { diary: Record<number, string> }).diary;

test(
  'the diary of the lost expedition: find a page in a ruin and read it in three languages',
  { tag: '@critical' },
  async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await openGame(page);
    const spots = await pagesNearHome(page);
    expect(spots.length).toBeGreaterThan(2);

    // Walk in through the door and stand by the first page.
    const { page: first } = spots[0]!;
    const from = { x: first.x + 0.9, z: first.z };
    await teleport(page, from.x, from.z, facing(from, first), 2500);
    await expect(page.locator('.hud-prompt')).toContainText('📖', { timeout: 30_000 });
    await shot(page, 'diary-page-in-ruin');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.hud-message')).toContainText('📖');
    await expect(page.locator('.hud-message')).toContainText('1 of 16');
    expect(await diary(page)).toEqual({ 1: first.id });
    // That spot is empty now.
    await page.waitForTimeout(500);
    await expect(page.locator('.hud-prompt', { hasText: '📖' })).toHaveCount(0);

    // A second page somewhere else is page 2 of the story.
    const { page: second } = spots[1]!;
    await teleport(
      page,
      second.x + 0.9,
      second.z,
      facing({ x: second.x + 0.9, z: second.z }, second),
      2500,
    );
    await expect(page.locator('.hud-prompt')).toContainText('📖', { timeout: 30_000 });
    await page.keyboard.press('KeyE');
    await expect(page.locator('.hud-message')).toContainText('2 of 16');

    // Read it in the backpack, in every language.
    const texts: string[] = [];
    for (const [lang, label, count] of [
      ['en', 'English', '2 of 16'],
      ['ru', 'Русский', '2 из 16'],
      ['sr', 'Srpski', '2 od 16'],
    ] as const) {
      await setLanguage(page, label);
      await page.locator('button.inventory').click();
      await page.locator('.journal-tabs [data-tab="books"]').click();
      await expect(page.locator('.backpack .diary-count')).toContainText(count);
      await expect(page.locator('.backpack .diary-page')).toHaveCount(2);
      await expect(page.locator('.backpack .diary-missing')).toHaveCount(14);
      // Mira's plant notes: all of them, each with a name and a text.
      await expect(page.locator('.backpack .nature-notes dt')).toHaveCount(13);
      await expect(page.locator('.backpack .nature-notes dd').first()).not.toBeEmpty();
      await shot(page, `diary-${lang}-list`);
      await page.locator('.backpack .diary-page[data-page="1"]').click();
      const text = await page.locator('.backpack .diary-text').innerText();
      expect(text.length).toBeGreaterThan(120);
      texts.push(text);
      await shot(page, `diary-${lang}-page`);
      // Escape goes back to the list first, then closes the backpack.
      await page.keyboard.press('Escape');
      await expect(page.locator('.backpack .diary-pages')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.backpack')).toHaveCount(0);
    }
    expect(new Set(texts).size).toBe(3);
    expect(texts[1]).toMatch(/[а-я]/);
    expect(texts[2]).not.toMatch(/[а-я]/);
    expect(errors).toEqual([]);
  },
);
