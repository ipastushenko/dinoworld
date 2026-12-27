import { test } from '@playwright/test';

import { shot } from './helpers';

/** Looks at every species model (the dev-only ?zoo page). */
test('zoo: every species model', async ({ page }) => {
  test.setTimeout(180_000);
  for (const [zoo, color] of [
    [0, 'normal'],
    [1, 'normal'],
    [2, 'normal'],
    [3, 'normal'],
    [4, 'normal'],
    [5, 'normal'],
    [6, 'normal'],
    [7, 'normal'],
    [8, 'normal'],
    [0, 'spotted'],
    [1, 'black'],
    [2, 'striped'],
  ] as const) {
    await page.goto(`/?zoo=${zoo}&color=${color}`);
    await page.waitForTimeout(2500);
    await shot(page, `zoo-${zoo}-${color}`);
  }
});

/** Rare colours up close: eyes, coins of the golden ones, frost of the white ones. */
test('zoo: golden and white up close', async ({ page }) => {
  test.setTimeout(180_000);
  for (const species of ['trex', 'stegosaurus', 'ptero', 'plesio', 'triceratops']) {
    for (const color of ['normal', 'gold', 'white']) {
      await page.goto(`/?zoo&portrait=${species}&color=${color}`);
      await page.waitForTimeout(1500);
      await shot(page, `rare-${species}-${color}`);
    }
  }
  for (const color of ['gold', 'white']) {
    await page.goto(`/?zoo=0&color=${color}`);
    await page.waitForTimeout(2000);
    await shot(page, `zoo-0-${color}`);
  }
});

/** The detailed models (up close in the game) next to the simple ones (farther away). */
test('zoo: detailed and simple models', async ({ page }) => {
  test.setTimeout(180_000);
  for (const zoo of [0, 1, 2, 3]) {
    for (const lod of ['detail', 'simple']) {
      await page.goto(`/?zoo=${zoo}&lod=${lod}`);
      await page.waitForTimeout(2000);
      await shot(page, `lod-${zoo}-${lod}`);
    }
  }
  for (const species of [
    'trex',
    'raptor',
    'triceratops',
    'stegosaurus',
    'longneck',
    'ptero',
    'deinosuchus',
    'sarcosuchus',
    'beelzebufo',
  ]) {
    await page.goto(`/?zoo&portrait=${species}`);
    await page.waitForTimeout(1500);
    await shot(page, `detail-${species}`);
  }
});
