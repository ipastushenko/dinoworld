import { test } from '@playwright/test';

const shots = (process.env.SHOTS ?? '').split(';').filter(Boolean);
test('shots', async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  for (const [i, q] of shots.entries()) {
    await page.goto(`/?gallery=museum&${q}`);
    await page.locator('.gallery canvas').waitFor();
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `notes/museum/fix/shot-${i}.png` });
  }
});
