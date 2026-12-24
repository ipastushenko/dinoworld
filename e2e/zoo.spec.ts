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
