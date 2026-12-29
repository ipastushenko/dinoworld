import { expect, test, type Page } from '@playwright/test';

import { openGame, setLanguage, shot } from './helpers';

const dispatch = (page: Page, action: unknown) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: unknown) => void)(a);
  }, action);

const give = (page: Page, patch: unknown) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: unknown) => void)(p);
  }, patch);

/** The fixes and hints after the playthrough: goal line, missing kinds, riddles, shop. */
test('hints: the next goal, where the missing kinds live, riddles and the shop', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = await openGame(page);
  await setLanguage(page, 'Русский');

  // A new game: the goal line says to build a pen first; 20 darts to start with.
  await expect(page.locator('.goal-line')).toContainText('Построй загон', { timeout: 30_000 });
  // No egg detector any more: eggs no longer lie about in the bushes.
  await expect(page.locator('.heat-bar')).toHaveCount(0);
  await shot(page, 'guide-01-start');

  // A farm with one longneck: the goal asks for a new kind and says where it lives.
  const pen = { id: 1, kind: 'penPlants', i: 2, j: 2, rot: 0, stock: 3, timer: 0 };
  const longneck = {
    id: 2,
    species: 'longneck',
    meals: 3,
    color: 'normal',
    pen: 1,
    fullness: 1,
    work: 0,
    made: 0,
  };
  const state = (await page.evaluate(() => (window.__dino?.state as () => unknown)())) as {
    farm: Record<string, unknown>;
  };
  await give(page, {
    farm: { ...state.farm, buildings: [pen], stars: 1 },
    dinos: [longneck],
    pedia: { longneck: ['normal'] },
    coins: 3,
  });
  await expect(page.locator('.goal-line')).toContainText('Найди новый вид', { timeout: 30_000 });
  // The minimap shows a 🎯 sign at the nearest place where that kind lives.
  await expect(page.locator('.hud-minimap')).not.toHaveAttribute('data-seek', '');
  await shot(page, 'guide-02-goal-species');

  // The farm board lists the missing kinds with their homes.
  await dispatch(page, { type: 'farmMenu', menu: { kind: 'board' } });
  await expect(page.locator('.goals .missing li')).toHaveCount(3, { timeout: 30_000 });
  await shot(page, 'guide-03-farm-missing');
  await dispatch(page, { type: 'farmMenu', menu: null });
  // The camp: the Dinopedia and shop tents.
  await dispatch(page, { type: 'enterCity' });
  await page.getByRole('button', { name: /Динопедия/ }).click();
  await expect(page.locator('.pedia .riddle').first()).toBeVisible();
  await shot(page, 'guide-04-pedia-riddles');
  await page.getByRole('button', { name: /Магазин/ }).click();
  await expect(page.locator('.shop .short').first()).toContainText('не хватает');
  await shot(page, 'guide-05-shop');
  await dispatch(page, { type: 'leaveCity' });

  expect(errors).toEqual([]);
});
