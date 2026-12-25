import { test } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

const EVERY_SPECIES_URL = '/?zoo&portrait=';

/**
 * Not a test: draws every species for the Dinopedia into public/dinos/<species>.png.
 * Run again when new kinds appear: `docker compose run --rm -e PICTURES=1 e2e npx playwright
 * test dinoPictures`.
 */
test('Dinopedia pictures', async ({ page }) => {
  test.skip(!process.env.PICTURES, 'only on demand: PICTURES=1');
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 200, height: 200 });
  // The portrait page without a kind lists every kind.
  await page.goto('/?zoo&portrait=list');
  const species = (await page.locator('#species').textContent())?.split(' ') ?? [];
  for (const s of species) {
    await page.goto(`${EVERY_SPECIES_URL}${s}`);
    await page.locator('.portrait canvas').waitFor();
    // See-through: no page colour behind the dinosaur.
    await page.addStyleTag({
      content: 'html, body, #root { background: transparent !important; }',
    });
    await page.waitForTimeout(800);
    await page.locator('.portrait canvas').screenshot({
      path: `public/dinos/${s}.png`,
      omitBackground: true,
    });
  }
});
