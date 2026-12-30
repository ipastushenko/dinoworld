import { expect, test, type CDPSession, type Page } from '@playwright/test';

/**
 * What the interface costs the frame — only on demand, on a site build:
 *   docker compose run --rm -e UI_COST=1 -e E2E_BASE_URL=http://web:4173 e2e npx playwright test uiCost
 * On the parent's screen (2560×1240 at 150%), "ultra", vsync off. In one run, standing still,
 * the interface is shown and hidden (Z) in turns, so the noise between runs does not matter.
 * A trace of the browser while standing counts repaints and the layers put together over the 3D
 * view. Report: notes/graphics/ui-cost[-UI_COST_TAG].md.
 */

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  writeFileSync: (path: string, text: string) => void;
  mkdirSync: (path: string, o: { recursive: boolean }) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

const ROUNDS = Number(process.env.UI_COST_ROUNDS ?? 4);
const HOLD_MS = Number(process.env.UI_COST_MS ?? 5000);

test.use({
  viewport: { width: 2560, height: 1240 },
  deviceScaleFactor: 1.5,
  launchOptions: {
    args: [
      '--use-gl=angle',
      '--use-angle=gl-egl',
      '--ignore-gpu-blocklist',
      '--enable-gpu',
      '--disable-gpu-vsync',
      '--disable-frame-rate-limit',
    ],
  },
});

type Api = Record<string, (...a: unknown[]) => unknown> & { noShows?: boolean; world?: unknown };
declare global {
  interface Window {
    __uiCost?: { frames: number[] };
  }
}

/** Frame gaps (ms) for `ms` milliseconds, and the 3D view's own CPU time per frame. */
async function frames(page: Page, ms: number) {
  return page.evaluate(async (ms) => {
    const api = (window as unknown as { __dino: Api }).__dino;
    const next = () => new Promise<number>((r) => requestAnimationFrame(r));
    api.gfxStats?.();
    const gaps: number[] = [];
    const from = performance.now();
    let last = await next();
    while (last - from < ms) {
      const t = await next();
      gaps.push(t - last);
      last = t;
    }
    const g = (api.gfxStats?.() ?? { cpuMs: 0, gpuMs: 0 }) as { cpuMs: number; gpuMs: number };
    gaps.sort((a, b) => a - b);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    return {
      fps: 1000 / mean,
      mean,
      p95: gaps[Math.floor(gaps.length * 0.95)] ?? 0,
      cpuMs: g.cpuMs,
      gpuMs: g.gpuMs,
    };
  }, ms);
}

async function teleport(page: Page, x: number, z: number, angle = 0) {
  await page.evaluate(
    async ([x, z, angle]) => {
      const api = (window as unknown as { __dino: Api }).__dino;
      api.hold?.(null);
      api.teleport!(x, z, angle);
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      await sleep(300);
      const until = performance.now() + 90_000;
      while (!api.chunksReady!() && performance.now() < until) await sleep(100);
      await sleep(2500);
    },
    [x, z, angle] as const,
  );
}

const isBare = (page: Page) => page.evaluate(() => !!document.querySelector('main.game.bare'));
async function setBare(page: Page, want: boolean) {
  if ((await isBare(page)) !== want) await page.keyboard.press('z');
  await expect.poll(() => isBare(page)).toBe(want);
  await page.waitForTimeout(600);
}

interface Trace {
  paints: number;
  rasters: number;
  paintMs: number;
  layout: number;
  styles: number;
  composite: number;
  seconds: number;
  paintedBy: string;
}
/** A trace of `ms` while standing: how often the page repaints and lays itself out. */
async function trace(page: Page, cdp: CDPSession, ms: number): Promise<Trace> {
  const events: { name: string; dur?: number; args?: { data?: Record<string, unknown> } }[] = [];
  const onData = (e: { value: object[] }) => {
    events.push(...(e.value as typeof events));
  };
  cdp.on('Tracing.dataCollected', onData);
  await cdp.send('Tracing.start', {
    categories: 'devtools.timeline,disabled-by-default-devtools.timeline',
    transferMode: 'ReportEvents',
  });
  await page.waitForTimeout(ms);
  const done = new Promise<void>((r) =>
    cdp.once('Tracing.tracingComplete', () => {
      r();
    }),
  );
  await cdp.send('Tracing.end');
  await done;
  cdp.off('Tracing.dataCollected', onData);
  const count = (n: string) => events.filter((e) => e.name === n).length;
  const paints = events.filter((e) => e.name === 'Paint');
  // Which elements are repainted (the trace names a node id; keep the size as a hint).
  const sizes = new Map<string, number>();
  for (const p of paints) {
    const c = p.args?.data?.clip as number[] | undefined;
    const key = c
      ? `${Math.round((c[2] ?? 0) - (c[0] ?? 0))}×${Math.round((c[5] ?? 0) - (c[1] ?? 0))}`
      : '?';
    sizes.set(key, (sizes.get(key) ?? 0) + 1);
  }
  const s = ms / 1000;
  return {
    paints: count('Paint') / s,
    rasters: count('RasterTask') / s,
    paintMs: paints.reduce((a, e) => a + (e.dur ?? 0), 0) / 1000 / s,
    layout: count('Layout') / s,
    styles: count('UpdateLayoutTree') / s,
    composite: count('Layerize') / s + count('UpdateLayer') / s,
    seconds: s,
    paintedBy: [...sizes]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k, n]) => `${k}: ${(n / s).toFixed(1)}/s`)
      .join(', '),
  };
}

interface Layers {
  count: number;
  areaScreens: number;
  big: string;
}
/** The layers the page is put together from, and their area (in whole screens). */
async function layers(cdp: CDPSession, screen: number): Promise<Layers> {
  const got = new Promise<{
    layers?: { width: number; height: number; drawsContent: boolean; layerId: string }[];
  }>((r) => cdp.once('LayerTree.layerTreeDidChange', r));
  await cdp.send('LayerTree.enable');
  const tree = await Promise.race([
    got,
    new Promise<{ layers?: [] }>((r) =>
      setTimeout(() => {
        r({});
      }, 4000),
    ),
  ]);
  await cdp.send('LayerTree.disable');
  const drawn = (tree.layers ?? []).filter((l) => l.drawsContent);
  const area = drawn.reduce((a, l) => a + l.width * l.height, 0);
  return {
    count: drawn.length,
    areaScreens: area / screen,
    big: drawn
      .filter((l) => l.width * l.height > screen * 0.02)
      .map((l) => `${l.width}×${l.height}`)
      .join(', '),
  };
}

const f1 = (v: number) => v.toFixed(1);
const f2 = (v: number) => v.toFixed(2);

test('what the interface costs the frame', async ({ page }) => {
  test.skip(!process.env.UI_COST, 'only on demand: UI_COST=1');
  test.setTimeout(900_000);
  await page.goto('/?quality=ultra&seed=7919&nocheck');
  await page.locator('.world-canvas canvas').click();
  await page.waitForFunction(
    () => typeof (window as unknown as { __dino?: Api }).__dino?.chunksReady === 'function',
    null,
    {
      timeout: 120_000,
    },
  );
  const lm = await page.evaluate(() => {
    const api = (window as unknown as { __dino: Api }).__dino;
    api.noShows = true;
    const st = api.state!() as { farm: object };
    // A full board: every kind of thing in the backpack shows on the HUD.
    api.give!({ coins: 999, planks: 120, metal: 40, farm: { ...st.farm, stars: 2 } });
    const w = api.world as {
      landmarks: { home: { x: number; z: number }; farm: { x: number; z: number } };
    };
    return w.landmarks;
  });
  const cdp = await page.context().newCDPSession(page);
  const screen = 2560 * 1.5 * 1240 * 1.5;

  const scenes = [
    { name: 'у лагеря днём', go: () => teleport(page, lm.home.x, lm.home.z - 4) },
    {
      name: 'на ферме ночью',
      go: async () => {
        await page.evaluate(() => (window as unknown as { __dino: Api }).__dino.skipTime!(13 * 25));
        await teleport(page, lm.farm.x, lm.farm.z - 10);
      },
    },
  ];
  const lines: string[] = [];
  for (const s of scenes) {
    await setBare(page, false);
    await s.go();
    const on: Awaited<ReturnType<typeof frames>>[] = [];
    const off: typeof on = [];
    for (let i = 0; i < ROUNDS; i++) {
      await setBare(page, false);
      on.push(await frames(page, HOLD_MS));
      await setBare(page, true);
      off.push(await frames(page, HOLD_MS));
    }
    const avg = (r: typeof on, k: keyof (typeof on)[number]) =>
      r.reduce((a, x) => a + x[k], 0) / r.length;
    const msOn = avg(on, 'mean');
    const msOff = avg(off, 'mean');
    await setBare(page, false);
    const tOn = await trace(page, cdp, HOLD_MS);
    const lOn = await layers(cdp, screen);
    await setBare(page, true);
    const tOff = await trace(page, cdp, HOLD_MS);
    const lOff = await layers(cdp, screen);
    await setBare(page, false);
    lines.push(
      `## ${s.name}`,
      '',
      '| | интерфейс есть | спрятан (Z) |',
      '|---|---|---|',
      `| кадров в секунду | ${f1(avg(on, 'fps'))} | ${f1(avg(off, 'fps'))} |`,
      `| мс на кадр (среднее) | ${f2(msOn)} | ${f2(msOff)} |`,
      `| мс на кадр (95%) | ${f2(avg(on, 'p95'))} | ${f2(avg(off, 'p95'))} |`,
      `| 3D: процессор, мс | ${f2(avg(on, 'cpuMs'))} | ${f2(avg(off, 'cpuMs'))} |`,
      `| 3D: видеокарта, мс | ${f2(avg(on, 'gpuMs'))} | ${f2(avg(off, 'gpuMs'))} |`,
      `| перерисовок (Paint) в секунду | ${f1(tOn.paints)} | ${f1(tOff.paints)} |`,
      `| растеризаций в секунду | ${f1(tOn.rasters)} | ${f1(tOff.rasters)} |`,
      `| мс на перерисовку в секунду | ${f2(tOn.paintMs)} | ${f2(tOff.paintMs)} |`,
      `| пересчётов раскладки (Layout) в секунду | ${f1(tOn.layout)} | ${f1(tOff.layout)} |`,
      `| пересчётов стилей в секунду | ${f1(tOn.styles)} | ${f1(tOff.styles)} |`,
      `| слоёв с рисунком | ${lOn.count} | ${lOff.count} |`,
      `| площадь слоёв, экранов | ${f2(lOn.areaScreens)} | ${f2(lOff.areaScreens)} |`,
      '',
      `**Интерфейс стоит ${f2(msOn - msOff)} мс кадра (${f1(((msOn - msOff) / msOff) * 100)}%).**`,
      '',
      `По раундам, мс: есть ${on.map((r) => f2(r.mean)).join(' / ')}; спрятан ${off.map((r) => f2(r.mean)).join(' / ')}.`,
      '',
      `Что перерисовывается (размер: раз в секунду): ${tOn.paintedBy || '—'}`,
      '',
      `Большие слои (больше 2% экрана): ${lOn.big || '—'}`,
      '',
    );
  }
  const tag = process.env.UI_COST_TAG ? `-${process.env.UI_COST_TAG}` : '';
  const fs = await nodeFs();
  fs.mkdirSync('notes/graphics', { recursive: true });
  const text = [
    `# Цена интерфейса${tag ? ` (${tag.slice(1)})` : ''}`,
    '',
    `${new Date().toISOString()}. Экран 2560×1240 при 150%, «ультра», без vsync; стоя, ${ROUNDS} раунда по ${HOLD_MS / 1000} с: интерфейс есть / спрятан (Z).`,
    '',
    ...lines,
  ].join('\n');
  fs.writeFileSync(`notes/graphics/ui-cost${tag}.md`, text);
  console.log(text);
  expect(lines.length).toBeGreaterThan(0);
});
