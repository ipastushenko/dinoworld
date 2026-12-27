import { expect, test, type Page } from '@playwright/test';

/**
 * The in-game speed bench (src/dev/bench.ts) in the test browser — only on demand:
 *   docker compose run --rm -e BENCH=1 -e E2E_BASE_URL=http://web:4173 e2e npx playwright test bench
 * (a site build with VITE_DEBUG_API=1 served by `vite preview`). The page measures itself and
 * the server writes notes/bench/. BENCH=quick or BENCH=diag measure less.
 *
 * BENCH_MACHINE picks what the browser pretends to be (all on this PC's RTX 4070):
 * - gpu: a healthy browser on the parent's screen (2560×1240 at 150%);
 * - broken: the same, but the page is put together on the processor (as Chrome after its graphics
 *   process crashed: "Compositing: Software only");
 * - nogpu: no graphics card at all (software WebGL, software compositing) at 1920×1080;
 * - i3: an ordinary i3 laptop at 1920×1080: the processor twice as slow (its built-in graphics
 *   are not imitated).
 * BENCH_QUALITY: ultra (default), high, low or auto. BENCH_TAG is added to the file name.
 *
 * `rafCheck` (RAF_CHECK=1): how fast plain canvases reach the screen (public/dev/raf2.html).
 */

declare const process: { env: Record<string, string | undefined> };

const MACHINE = process.env.BENCH_MACHINE ?? 'gpu';
const QUALITY = process.env.BENCH_QUALITY ?? 'ultra';

const FREE = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];
const GPU = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'];
const SOFT = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

interface Machine {
  args: string[];
  viewport: { width: number; height: number };
  scale: number;
  cpuSlowdown: number;
}
const PARENT_SCREEN = { width: 2560, height: 1240 };
const LAPTOP_SCREEN = { width: 1920, height: 1080 };
const MACHINES: Record<string, Machine> = {
  gpu: { args: [...GPU, ...FREE], viewport: PARENT_SCREEN, scale: 1.5, cpuSlowdown: 1 },
  broken: {
    args: [...GPU, '--disable-gpu-compositing', ...FREE],
    viewport: PARENT_SCREEN,
    scale: 1.5,
    cpuSlowdown: 1,
  },
  nogpu: {
    args: [...SOFT, '--disable-gpu-compositing', ...FREE],
    viewport: LAPTOP_SCREEN,
    scale: 1,
    cpuSlowdown: 1,
  },
  i3: { args: [...GPU, ...FREE], viewport: LAPTOP_SCREEN, scale: 1, cpuSlowdown: 2 },
};
const M: Machine = MACHINES[MACHINE] ?? MACHINES.gpu!;

test.use({
  viewport: M.viewport,
  deviceScaleFactor: M.scale,
  launchOptions: { args: M.args },
});

async function slowDown(page: Page) {
  if (M.cpuSlowdown <= 1) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: M.cpuSlowdown });
}

test('speed bench inside the game', async ({ page }) => {
  test.skip(!process.env.BENCH, 'only on demand: BENCH=1');
  test.setTimeout(1_800_000);
  const mode = ['quick', 'diag', 'parts'].includes(process.env.BENCH ?? '')
    ? process.env.BENCH
    : '';
  await slowDown(page);
  const tag = process.env.BENCH_TAG ? `-${process.env.BENCH_TAG}` : '';
  const name = `${MACHINE}-${QUALITY}${tag}`;
  // More of the address (BENCH_URL), like `&nofeel` (no weather on the glass).
  const more = process.env.BENCH_URL ?? '';
  await page.goto(`/?quality=${QUALITY}&seed=7919&nocheck&bench=${mode}&name=${name}${more}`);
  await page.locator('.world-canvas canvas').click();
  await page.waitForFunction(() => window.__dino?.benchResult !== undefined, null, {
    timeout: 1_780_000,
    polling: 2000,
  });
  const r = (await page.evaluate(() => window.__dino?.benchResult)) as { rows: unknown[] };
  expect(r.rows.length).toBeGreaterThan(1);
});

test('rafCheck: plain canvases on this machine', async ({ page }) => {
  test.skip(!process.env.RAF_CHECK, 'only on demand: RAF_CHECK=1');
  test.setTimeout(180_000);
  await slowDown(page);
  await page.goto('/dev/raf2.html');
  await page.waitForFunction(() => (window as { __raf?: unknown }).__raf !== undefined, null, {
    timeout: 170_000,
    polling: 1000,
  });
  const r = (await page.evaluate(() => (window as { __raf?: unknown }).__raf)) as {
    cases: Record<string, { fps: number }>;
  };
  console.log(MACHINE, JSON.stringify(r.cases));
  expect(Object.keys(r.cases).length).toBeGreaterThan(3);
});
