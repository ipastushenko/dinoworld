import { expect, test, type Page } from '@playwright/test';

import { newGameText, openGame, openHelp, setLanguage, shot, teleport, type Vec2 } from './helpers';

interface Plot extends Vec2 {
  entrance: Vec2;
}

const give = (page: Page, patch: Record<string, unknown>) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: unknown) => void)(p);
  }, patch);

const dispatch = (page: Page, action: Record<string, unknown>) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: unknown) => void)(a);
  }, action);

const plotOf = (page: Page) =>
  page.evaluate(() => (window.__dino?.world as { landmarks: { farm: Plot } }).landmarks.farm);

/** What each language says in a few places, to know the switch worked everywhere. */
const SAYS = {
  en: {
    welcome: 'keeper of the valley',
    label: 'English',
    newGame: 'New game',
    help: 'walk',
    build: 'Building',
    tab: 'Quests',
  },
  ru: {
    welcome: 'хранитель долины',
    label: 'Русский',
    newGame: 'Новая игра',
    help: 'ходить',
    build: 'Стройка',
    tab: 'Задания',
  },
  sr: {
    welcome: 'čuvar doline',
    label: 'Srpski',
    newGame: 'Nova igra',
    help: 'hodaj',
    build: 'Gradnja',
    tab: 'Zadaci',
  },
} as const;

test(
  'the game speaks English, Russian and Serbian and remembers the choice',
  { tag: '@critical' },
  async ({ page }) => {
    test.setTimeout(300_000);
    const errors = await openGame(page);

    // English by default.
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await newGameText(page)).toContain('New game');
    await expect(page.locator('.hud-message')).toContainText('keeper of the valley', {
      timeout: 30_000,
    });

    const plot = await plotOf(page);
    await give(page, { coins: 200, planks: 100, metal: 50 });
    for (const lang of ['en', 'ru', 'sr'] as const) {
      const says = SAYS[lang];
      await setLanguage(page, says.label);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      expect(await newGameText(page)).toContain(says.newGame);
      await openHelp(page);
      await expect(page.locator('.hud-help')).toContainText(says.help, { timeout: 30_000 });
      await page.keyboard.press('KeyH');
      // The backpack: every thing with what it is for; the ⚙️ settings.
      await page.locator('button.inventory').click();
      await expect(page.locator('.backpack .bag-list li')).toHaveCount(10);
      await shot(page, `lang-${lang}-backpack`);
      await page.keyboard.press('Escape');
      await expect(page.locator('.backpack')).toHaveCount(0);
      await page.locator('.settings-button').click();
      await shot(page, `lang-${lang}-settings`);
      await page.keyboard.press('Escape');
      // The welcome message changes language too: the game keeps only its key.
      await dispatch(page, { type: 'note', message: { key: 'msg.welcome' } });
      await expect(page.locator('.hud-message')).toContainText(says.welcome);

      // Build mode at the farm entrance.
      await teleport(
        page,
        plot.entrance.x,
        plot.entrance.z,
        Math.atan2(plot.x - plot.entrance.x, plot.z - plot.entrance.z),
        2500,
      );
      await page.keyboard.press('b');
      await expect(page.getByRole('toolbar')).toHaveAttribute('aria-label', says.build, {
        timeout: 30_000,
      });
      await page.waitForTimeout(1500);
      await shot(page, `lang-${lang}-build`);
      await page.keyboard.press('b');

      // The camp: quests; then the farm board.
      await dispatch(page, { type: 'enterCity' });
      await page.getByRole('button', { name: new RegExp(says.tab) }).click();
      await expect(page.locator('.quest-board')).toBeVisible();
      await shot(page, `lang-${lang}-quests`);
      await dispatch(page, { type: 'leaveCity' });
      await dispatch(page, { type: 'farmMenu', menu: { kind: 'board' } });
      await expect(page.locator('.farm-menu .farm-panel')).toBeVisible();
      await shot(page, `lang-${lang}-farm`);
      await dispatch(page, { type: 'farmMenu', menu: null });
    }

    // The choice survives a reload.
    await page.reload();
    await page.waitForFunction(() => typeof window.__dino?.sim === 'function', null, {
      timeout: 60_000,
    });
    await expect(page.locator('html')).toHaveAttribute('lang', 'sr');
    expect(await newGameText(page)).toContain('Nova igra');
    await shot(page, 'lang-sr-forest');
    expect(errors).toEqual([]);
  },
);
