import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, teleport, waitForChunks } from './helpers';

interface BridgeInfo {
  x: number;
  z: number;
  angle: number;
  length: number;
}

const bridges = (page: Page) =>
  page.evaluate(() => (window.__dino?.world as { bridges: () => BridgeInfo[] }).bridges());

test('rivers: a winding river, a bridge where the road crosses it, and the big map', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = await openGame(page, { quality: 'high' });
  const [bridge] = await bridges(page);
  expect(bridge).toBeDefined();
  if (!bridge) return;
  const along = { x: Math.sin(bridge.angle), z: Math.cos(bridge.angle) };
  // Up the river from the bridge (the river crosses the road), looking back at it.
  const side = { x: along.z, z: -along.x };
  const from = { x: bridge.x + side.x * 22, z: bridge.z + side.z * 22 };
  await teleport(page, from.x, from.z, Math.atan2(bridge.x - from.x, bridge.z - from.z), 300);
  await waitForChunks(page);
  await page.waitForTimeout(1500);
  await shot(page, 'river-01-bridge');

  // On the bridge, looking along the road: water on both sides.
  await teleport(page, bridge.x, bridge.z, bridge.angle, 300);
  await waitForChunks(page);
  await page.waitForTimeout(1200);
  const hero = await page.evaluate(
    () => (window.__dino?.sim as () => { hero: { x: number } })().hero,
  );
  expect(Math.abs(hero.x - bridge.x)).toBeLessThan(3);
  await shot(page, 'river-02-on-the-bridge');

  // Looking down the river from the bridge.
  await teleport(page, bridge.x, bridge.z, bridge.angle + Math.PI / 2, 300);
  await page.waitForTimeout(1200);
  await shot(page, 'river-03-down-the-river');

  // The big map shows the rivers as blue lines.
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(1500);
  await shot(page, 'river-04-big-map');
  await page.keyboard.press('KeyM');
  expect(errors).toEqual([]);
});
