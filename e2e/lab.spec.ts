import { expect, test, type Page } from '@playwright/test';

import { openGame, setLanguage, shot, skipTime, teleport, waitForChunks } from './helpers';

const dispatch = (page: Page, action: unknown) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: unknown) => void)(a);
  }, action);

const give = (page: Page, patch: unknown) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: unknown) => void)(p);
  }, patch);

interface LabState {
  lab: {
    study: {
      puzzle: { board: { top: number[]; bottom: (number | null)[]; partner: number[] } };
    } | null;
  };
}
const state = (page: Page) =>
  page.evaluate(() => (window.__dino?.state as () => unknown)()) as Promise<
    LabState & Record<string, unknown>
  >;

/** The lab: study DNA with the ladder puzzle, cross two kinds, see the new kind everywhere. */
test('lab: DNA, crossing and my discoveries', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await openGame(page);
  await setLanguage(page, 'Русский');
  const s = (await state(page)) as unknown as { farm: Record<string, unknown> };
  const lab = { id: 1, kind: 'lab', i: 8, j: 8, rot: 0, stock: 0, timer: 0 };
  const pen = { id: 2, kind: 'penPlants', i: 2, j: 2, rot: 0, stock: 5, timer: 0 };
  await give(page, {
    farm: { ...s.farm, buildings: [lab, pen], stars: 3 },
    dinopedia: { stegosaurus: ['normal'], paraso: ['normal'], triceratops: ['normal'] },
    coins: 200,
  });
  // The lab opens at the lab on the farm (E there sends this).
  await dispatch(page, { type: 'enterCity', tab: 'lab' });
  await expect(page.locator('.city.in-lab h2')).toContainText('Лаборатория');
  await expect(page.locator('.city .tents')).toHaveCount(0);
  await expect(page.locator('.lab')).toBeVisible();
  await shot(page, 'lab-01-tab');

  // Study the stegosaurus: one wrong try, then the right ladder.
  await page.getByRole('button', { name: /Стегозавр/ }).click();
  const cells = page.locator('.dna-bottom');
  const n = await cells.count();
  for (let i = 0; i < n; i++) await cells.nth(i).click();
  await page.getByRole('button', { name: /Проверить/ }).click();
  await shot(page, 'lab-02-dna-check');
  for (const species of ['stegosaurus', 'paraso']) {
    if (species === 'paraso') {
      await page.getByRole('button', { name: /Закрыть/ }).click();
      await page.getByRole('button', { name: /Паразауролоф/ }).click();
    }
    const now = await state(page);
    const board = now.lab.study?.puzzle.board;
    if (!board) throw new Error('no DNA on the table');
    for (let i = 0; i < board.top.length; i++) {
      const want = board.partner[board.top[i] ?? 0];
      for (let k = 0; k < 6; k++) {
        const b = (await state(page)).lab.study?.puzzle.board.bottom[i];
        if (b === want) break;
        await cells.nth(i).click();
      }
    }
    await page.getByRole('button', { name: /Проверить/ }).click();
    await expect(page.locator('.lab-solved')).toBeVisible();
  }
  await shot(page, 'lab-03-solved');
  await page.getByRole('button', { name: /Закрыть/ }).click();

  // Cross: stegosaurus body, parasaurolophus head.
  await page.locator('.lab-pick select').nth(0).selectOption('stegosaurus');
  await page.locator('.lab-pick select').nth(1).selectOption('paraso');
  await page.locator('.lab-pick input').fill('Трубозавр');
  await shot(page, 'lab-04-cross');
  await page.getByRole('button', { name: /Создать яйцо/ }).click();
  await expect(page.locator('.hud-message')).toContainText('Трубозавр', { timeout: 10_000 });

  // My discoveries in the Dinopedia tent of the camp.
  await dispatch(page, { type: 'leaveCity' });
  await dispatch(page, { type: 'enterCity', tab: 'pedia' });
  await expect(page.locator('.card.discovery')).toContainText('Трубозавр');
  await page.locator('.card.discovery').scrollIntoViewIfNeeded();
  await shot(page, 'lab-05-discoveries');

  // The new kind on the farm, in a lab colour.
  const now = (await state(page)) as unknown as {
    dinos: unknown[];
    lab: { hybrids: { id: number }[] };
  };
  const id = now.lab.hybrids[0]?.id ?? 0;
  const baby = (n: number, color: string) => ({
    id: 900 + n,
    species: 'stegosaurus',
    meals: 3,
    color,
    pen: 2,
    fullness: 1,
    work: 0,
    made: 0,
    hybrid: { id, parts: 'paraso' },
  });
  await give(page, { dinos: [baby(1, 'rainbow'), baby(2, 'glow'), baby(3, 'crystal')], eggs: [] });
  await dispatch(page, { type: 'leaveCity' });
  await dispatch(page, { type: 'farmMenu', menu: { kind: 'board' } });
  await expect(page.locator('.farm-dino').first()).toContainText('Трубозавр');
  await shot(page, 'lab-06-farm-panel');
  await dispatch(page, { type: 'farmMenu', menu: null });
  await page.waitForTimeout(1500);
  const plot = await page.evaluate(
    () =>
      (
        window.__dino?.world as {
          landmarks: { farm: { x: number; z: number; entrance: { x: number; z: number } } };
        }
      ).landmarks.farm,
  );
  const at = {
    x: plot.entrance.x + (plot.x - plot.entrance.x) * 0.3,
    z: plot.entrance.z + (plot.z - plot.entrance.z) * 0.3,
  };
  await teleport(page, at.x, at.z, Math.atan2(plot.x - at.x, plot.z - at.z), 500);
  await waitForChunks(page);
  await page.waitForTimeout(3000);
  await shot(page, 'lab-07-farm-3d');
  // They are drawn in their own body: the stegosaurus with the parasaurolophus' head (baked in
  // the background the first time, a few seconds).
  await expect
    .poll(() => page.evaluate(() => (window.__dino?.hybridsShown as () => number)()), {
      timeout: 60_000,
    })
    .toBeGreaterThan(0);
  await shot(page, 'lab-07b-hybrid-bodies');
  // The lab up close: a glass dome with a glowing egg, tanks and an antenna; a ticket booth
  // beside it with visitors in line. Then the same at night, when the flasks glow brighter.
  const cellSize = 2;
  const minX = plot.x - 24;
  const minZ = plot.z - 24;
  const kassa = { id: 3, kind: 'kassa', i: 12, j: 8, rot: 0, stock: 12, timer: 0 };
  const farm = ((await state(page)) as unknown as { farm: { buildings: unknown[] } }).farm;
  await give(page, { farm: { ...farm, buildings: [...farm.buildings, kassa] } });
  const look = { x: minX + 12 * cellSize, z: minZ + 15.5 * cellSize };
  const middle = { x: minX + 11.5 * cellSize, z: minZ + 9.5 * cellSize };
  await teleport(page, look.x, look.z, Math.atan2(middle.x - look.x, middle.z - look.z), 2500);
  await shot(page, 'lab-08-lab-and-kassa-day');
  await skipTime(page, 330);
  await page.waitForTimeout(2500);
  await shot(page, 'lab-09-lab-and-kassa-night');
  expect(errors).toEqual([]);
});
