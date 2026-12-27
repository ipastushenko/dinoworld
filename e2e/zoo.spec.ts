import { test } from '@playwright/test';

import { shot } from './helpers';

/** Looks at every species model (the dev-only ?zoo page). */
test('zoo: every species model', async ({ page }) => {
  test.setTimeout(120_000);
  for (const [zoo, color] of [
    [0, 'normal'],
    [1, 'normal'],
    [2, 'normal'],
    [3, 'normal'],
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
  test.setTimeout(120_000);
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
