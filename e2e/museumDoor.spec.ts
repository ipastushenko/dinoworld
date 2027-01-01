import { expect, test, type Page } from '@playwright/test';

import { openGame, teleport } from './helpers';

declare const process: { env: Record<string, string | undefined> };

/**
 * In and out of the museum just by walking through its front door: pictures one after another
 * (notes/museum/door/), to see that nothing jumps when the valley hands over to the museum and
 * back. On demand: DOOR=1.
 */
const DIR = 'notes/museum/door';

interface Site {
  x: number;
  z: number;
  d: number;
  face: { x: number; z: number };
}

const inside = (page: Page) =>
  page.evaluate(
    () =>
      (window.__dino?.state as () => { arch: { museum: { inside: boolean } } })().arch.museum
        .inside,
  );

/** Holds a key, taking a picture every so often; returns whether the hero was inside at each. */
async function walkShooting(page: Page, key: string, shots: number, name: string) {
  const seen: boolean[] = [];
  await page.keyboard.down(key);
  for (let i = 0; i < shots; i++) {
    await page.screenshot({ path: `${DIR}/${name}-${String(i).padStart(2, '0')}.png` });
    seen.push(await inside(page));
  }
  await page.keyboard.up(key);
  return seen;
}

test.describe('the museum door', () => {
  test.skip(!process.env.DOOR, 'on demand: DOOR=1');
  test.setTimeout(240_000);

  test('walks in through the vestibule and out again, the view going on', async ({ page }) => {
    const errors = await openGame(page, { quality: 'high' });
    const m = await page.evaluate(
      () => (window.__dino?.world as { landmarks: { museum: Site } }).landmarks.museum,
    );
    const out = m.d / 2 + 6;
    const toDoor = Math.atan2(-m.face.x, -m.face.z);
    await teleport(page, m.x + m.face.x * out, m.z + m.face.z * out, toDoor, 4000);
    const goingIn = await walkShooting(page, 'ArrowUp', 36, 'in');
    console.log('in:', goingIn.map((b) => (b ? 'M' : 'v')).join(''));
    expect(goingIn.at(-1)).toBe(true);
    // Round towards the way out (where the hero stands), and back out.
    await page.evaluate(() => {
      const m = (window.__dino?.museum as () => { walker: { x: number; z: number } })();
      const to = window.__dino?.museumTo as (x: number, z: number, a: number) => void;
      to(0, m.walker.z, Math.PI);
    });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${DIR}/turned.png` });
    expect(await inside(page)).toBe(true);
    const goingOut = await walkShooting(page, 'ArrowUp', 40, 'out');
    console.log('out:', goingOut.map((b) => (b ? 'M' : 'v')).join(''));
    expect(goingOut.at(-1)).toBe(false);
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });
});
