import { expect, test, type Page } from '@playwright/test';

import { openGame, teleport } from './helpers';

declare const process: { env: Record<string, string | undefined> };

/**
 * Playing the museum like a child would (on demand: PLAY=1): up the front steps to the door,
 * into the columns, in through the door, turning round to the way out, and into the benches.
 * Pictures go to notes/playthrough/museum/.
 */
const DIR = 'notes/playthrough/museum';

interface Site {
  x: number;
  z: number;
  w: number;
  d: number;
  face: { x: number; z: number };
  door: { x: number; z: number };
}

const hero = (page: Page) =>
  page.evaluate(() => (window.__dino?.sim as () => { hero: { x: number; z: number } })().hero);
const walker = (page: Page) =>
  page.evaluate(
    () => (window.__dino?.museum as () => { walker: { x: number; z: number } })().walker,
  );
const museumTo = (page: Page, x: number, z: number, angle: number) =>
  page.evaluate(
    ([px, pz, a]) => {
      (window.__dino?.museumTo as (x: number, z: number, a: number) => void)(px, pz, a);
    },
    [x, z, angle] as const,
  );

interface Cam {
  x: number;
  y: number;
  z: number;
  up: number;
}
const cam = (page: Page) => page.evaluate(() => (window.__dino?.museumCamera as () => Cam)());

async function hold(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

test.describe('the museum, played', () => {
  test.skip(!process.env.PLAY, 'on demand: PLAY=1');
  test.setTimeout(240_000);

  test('up the steps, in through the door, round the benches', async ({ page }) => {
    const errors = await openGame(page, { quality: 'high' });
    const m = await page.evaluate(
      () => (window.__dino?.world as { landmarks: { museum: Site } }).landmarks.museum,
    );
    // In front of the steps, looking at the door.
    const out = m.d / 2 + 12;
    const start = { x: m.x + m.face.x * out, z: m.z + m.face.z * out };
    const toDoor = Math.atan2(-m.face.x, -m.face.z);
    await teleport(page, start.x, start.z, toDoor, 3000);
    await page.screenshot({ path: `${DIR}/1-front.png` });

    // Walk straight up: the steps carry the hero onto the portico, the wall stops them.
    await hold(page, 'ArrowUp', 1700);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${DIR}/2-on-the-steps.png` });
    await hold(page, 'ArrowUp', 3500);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${DIR}/3-at-the-door.png` });
    const atDoor = await hero(page);
    const fromCentre = Math.hypot(atDoor.x - m.x, atDoor.z - m.z);
    // Not inside the building: stopped in the doorway (the wall stands d/2 - 4 out).
    expect(fromCentre).toBeGreaterThan(m.d / 2 - 4 - 0.8);
    expect(Math.hypot(atDoor.x - m.door.x, atDoor.z - m.door.z)).toBeLessThan(3.5);
    await expect(page.locator('.hud-prompt')).toBeVisible();

    // A column of the portico: walking into it, the hero stays outside it.
    const side = { x: m.face.z, z: -m.face.x };
    const colX = -m.w / 2 + 2.5 + ((m.w - 5) * 4) / 7;
    const col = {
      x: m.x + side.x * colX + m.face.x * (m.d / 2 - 1.6),
      z: m.z + side.z * colX + m.face.z * (m.d / 2 - 1.6),
    };
    await teleport(page, col.x + m.face.x * 3, col.z + m.face.z * 3, toDoor, 1500);
    await hold(page, 'ArrowUp', 1500);
    const byColumn = await hero(page);
    expect(Math.hypot(byColumn.x - col.x, byColumn.z - col.z)).toBeGreaterThan(1.1);
    await page.screenshot({ path: `${DIR}/4-column.png` });

    // In through the door.
    await teleport(page, m.door.x, m.door.z, toDoor, 1500);
    const pressed = Date.now();
    await page.keyboard.press('e');
    await expect(page.locator('.museum-view')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => typeof window.__dino?.museum === 'function'), {
        intervals: [50],
      })
      .toBe(true);
    console.log(`in through the door: ${Date.now() - pressed} ms`);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${DIR}/5-inside.png` });

    // Turned round: the way out shows the sunny valley.
    const plan = await page.evaluate(
      () => (window.__dino?.museum as () => { plan: { exit: { x: number; z: number } } })().plan,
    );
    await museumTo(page, plan.exit.x, plan.exit.z + 9, Math.PI);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${DIR}/6-way-out.png` });

    // A bench in the entrance hall: walking into it, the hero stops in front.
    await museumTo(page, 6, -14, 0);
    await page.waitForTimeout(300);
    await hold(page, 'ArrowUp', 1500);
    expect((await walker(page)).z).toBeLessThan(-11.3);
    await page.screenshot({ path: `${DIR}/7-bench.png` });

    // A bench in the gallery.
    await museumTo(page, 0, 5, 0);
    await page.waitForTimeout(300);
    await hold(page, 'ArrowUp', 1500);
    expect((await walker(page)).z).toBeLessThan(8.7);
    await page.screenshot({ path: `${DIR}/8-gallery-bench.png` });

    // The camera, as in the valley: dragging the mouse turns it round the hero and up to
    // the ceiling, the wheel brings it nearer, V goes through the hero's eyes, and walking
    // brings it back behind the back.
    await museumTo(page, 0, 14, 0);
    await page.waitForTimeout(800);
    const behind = await cam(page);
    const box = page.locator('.museum-canvas');
    const area = await box.boundingBox();
    if (!area) throw new Error('no museum canvas');
    const cx = area.x + area.width / 2;
    const cy = area.y + area.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(cx + 260, cy, { steps: 8 });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(800);
    const turned = await cam(page);
    expect(Math.hypot(turned.x - behind.x, turned.z - behind.z)).toBeGreaterThan(1.5);
    await page.screenshot({ path: `${DIR}/10-camera-turned.png` });
    await page.mouse.move(cx, cy);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(cx, cy - 170, { steps: 8 });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(800);
    const up = await cam(page);
    expect(up.up).toBeGreaterThan(behind.up + 0.3);
    await page.screenshot({ path: `${DIR}/11-camera-up.png` });
    // Walking: the view slides back behind the hero.
    await hold(page, 'ArrowUp', 900);
    await page.waitForTimeout(800);
    const back = await cam(page);
    expect(back.up).toBeLessThan(up.up - 0.2);
    // The wheel: nearer.
    await museumTo(page, 0, 14, 0);
    await page.waitForTimeout(800);
    const far = await cam(page);
    await page.mouse.move(cx, cy);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -120);
    await page.waitForTimeout(900);
    const near = await cam(page);
    expect(Math.hypot(near.x, near.z - 14)).toBeLessThan(Math.hypot(far.x, far.z - 14) - 0.5);
    await page.screenshot({ path: `${DIR}/12-camera-near.png` });
    // V until the view through the eyes: the camera at the hero's head.
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('v');
      await page.waitForTimeout(500);
      const now = await cam(page);
      if (Math.hypot(now.x, now.z - 14) < 0.6) break;
    }
    const eyes = await cam(page);
    expect(Math.hypot(eyes.x, eyes.z - 14)).toBeLessThan(0.6);
    await page.screenshot({ path: `${DIR}/13-camera-eyes.png` });
    // Back to the usual view for the rest.
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('v');
      await page.waitForTimeout(300);
      if (Math.hypot((await cam(page)).x, (await cam(page)).z - 14) > 2) break;
    }

    // Down the gallery past the vines and the torches.
    await museumTo(page, 0, 24, 0);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${DIR}/9-gallery.png` });
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });
});
