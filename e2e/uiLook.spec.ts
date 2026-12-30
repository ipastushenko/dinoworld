import { test, type Page } from '@playwright/test';

import { openGame, setLanguage, waitForChunks } from './helpers';

declare const process: { env: Record<string, string | undefined> };

/**
 * Pictures of the interface, on demand (UI_LOOK=1): the ?gallery=ui sheet and the game's own
 * screens (HUD, camp, backpack, map, settings) in every language, at the size of a laptop and
 * of the parent's wide screen. Pictures go to notes/ui/<UI_TAG>/ (UI_TAG defaults to "now").
 *
 *   docker compose run --rm -e UI_LOOK=1 [-e UI_TAG=before] e2e npx playwright test uiLook
 */
const DIR = `notes/ui/${process.env.UI_TAG ?? 'now'}`;

const SIZES = [
  { name: 'small', width: 1280, height: 720 },
  { name: 'wide', width: 1707, height: 827 },
];
const LANGS = [
  ['en', 'English'],
  ['ru', 'Русский'],
  ['sr', 'Srpski'],
] as const;

const snap = (page: Page, name: string) =>
  page.waitForTimeout(600).then(() => page.screenshot({ path: `${DIR}/${name}.png` }));

const dispatch = (page: Page, action: object) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: object) => void)(a);
  }, action);

test.describe('the look of the interface (pictures)', () => {
  test.skip(!process.env.UI_LOOK, 'only on demand: UI_LOOK=1');

  test('the ?gallery=ui sheet', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto('/?gallery=ui');
    await page.locator('.ui-gallery').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await snap(page, 'gallery-ui');
  });

  for (const size of SIZES) {
    test(`the game's screens, ${size.name}`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize(size);
      await openGame(page, { quality: 'high' });
      await waitForChunks(page);
      for (const [lang, label] of LANGS) {
        if (lang !== 'en') await setLanguage(page, label);
        const tag = `${size.name}-${lang}`;
        await snap(page, `hud-${tag}`);
        await page.keyboard.press('KeyL');
        await snap(page, `lens-${tag}`);
        await page.keyboard.press('KeyL');
        for (const message of [
          { key: 'msg.grown', params: { species: 'trex' } },
          { key: 'msg.diary.found', params: { n: 5, total: 16, title: '…' } },
          { key: 'msg.star', params: { stars: 2 } },
        ])
          await dispatch(page, { type: 'note', message });
        await snap(page, `notes-${tag}`);
        await page.keyboard.press('KeyH');
        await snap(page, `help-${tag}`);
        await page.keyboard.press('KeyH');
        await dispatch(page, { type: 'enterCity', tab: 'quests' });
        await snap(page, `camp-quests-${tag}`);
        await dispatch(page, { type: 'cityTab', tab: 'shop' });
        await snap(page, `camp-shop-${tag}`);
        await dispatch(page, { type: 'leaveCity' });
        await page.keyboard.press('KeyJ');
        await snap(page, `bag-${tag}`);
        await page.keyboard.press('Escape');
        await page.keyboard.press('KeyM');
        await snap(page, `map-${tag}`);
        await page.keyboard.press('Escape');
        await page.locator('.settings-button').click();
        await snap(page, `settings-${tag}`);
        await page.keyboard.press('Escape');
      }
    });
  }
});
