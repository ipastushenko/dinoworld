import { expect, test, type Browser, type Page } from '@playwright/test';

import { findBiome, findBuilding, openGame, skipTime, teleport, waitForChunks } from './helpers';

/**
 * The graphics analysis — only on demand:
 *   docker compose run --rm -e GFX=1 e2e npx playwright test gfxAnalysis
 * Screens (as the parent's: 2560×1240 at 150%), levels and scenes; then, on the parent's
 * screen at "Beautiful", one switch at a time (the bench in gfxSwitches.ts). Frames per
 * second, processor and graphics card time per frame, draw calls and triangles go to
 * notes/graphics/analysis/ (JSON and a table). Set GFX_QUICK=1 for a short run.
 */

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;
const OUT = 'notes/graphics/analysis';

interface Screen {
  name: string;
  width: number;
  height: number;
  scale: number;
}
const SCREENS: Screen[] = [
  { name: '1280x800@1', width: 1280, height: 800, scale: 1 },
  { name: '1920x1080@1', width: 1920, height: 1080, scale: 1 },
  { name: '1920x1080@2', width: 1920, height: 1080, scale: 2 },
  { name: 'parent 2560x1240@1.5', width: 2560, height: 1240, scale: 1.5 },
];
const PARENT = SCREENS[3]!;
const QUICK = Boolean(process.env.GFX_QUICK);

interface Row {
  screen: string;
  level: string;
  scene: string;
  change: string;
  fps: number;
  frameMs: number;
  cpuMs: number;
  gpuMs: number;
  calls: number;
  triangles: number;
  renders: number;
  mpix: number;
}

interface Stats {
  frames: number;
  cpuMs: number;
  gpuMs: number;
  rendersPerFrame: number;
  width: number;
  height: number;
}
interface Info {
  calls: number;
  triangles: number;
}

async function measure(page: Page, ms: number) {
  await page.evaluate(() => (window.__dino?.gfxStats as () => Stats)());
  const fps = await page.evaluate(
    (duration) =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = () => {
          frames++;
          if (performance.now() - start < duration) requestAnimationFrame(tick);
          else resolve(frames / ((performance.now() - start) / 1000));
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
  // Timer results come a little late.
  await page.waitForTimeout(200);
  const s = await page.evaluate(() => (window.__dino?.gfxStats as () => Stats)());
  const info = await page.evaluate(() => (window.__dino?.graphicsInfo as () => Info)());
  return {
    fps,
    frameMs: 1000 / fps,
    cpuMs: s.cpuMs,
    gpuMs: s.gpuMs,
    calls: info.calls,
    triangles: info.triangles,
    renders: s.rendersPerFrame,
    mpix: (s.width * s.height) / 1e6,
  };
}

const setGfx = (page: Page, g: object) =>
  page.evaluate((x) => {
    (window.__dino?.setGfx as (o: object) => void)(x);
  }, g);
const dispatch = (page: Page, action: object) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: object) => void)(a);
  }, action);
const give = (page: Page, patch: object) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: object) => void)(p);
  }, patch);
const hold = (page: Page, input: object | null) =>
  page.evaluate((i) => {
    (window.__dino?.hold as (x: object | null) => void)(i);
  }, input);
const weather = (page: Page, w: object | null) =>
  page.evaluate((x) => {
    const api = window.__dino as Record<string, unknown>;
    if (x) api.forceWeather = x;
    else delete api.forceWeather;
  }, w);

interface Lm {
  home: { x: number; z: number };
  dark: { x: number; z: number };
  camps: { x: number; z: number }[];
  farm: { x: number; z: number; rect: { maxZ: number } };
}

interface Scene {
  name: string;
  go: (page: Page) => Promise<void>;
}

async function scenes(page: Page): Promise<Scene[]> {
  const lm = (await page.evaluate(
    () => (window.__dino?.world as { landmarks: unknown }).landmarks,
  )) as Lm;
  const forest = await findBiome(page, 'forest');
  const jungle = await findBiome(page, 'jungle');
  const ruin = (await findBuilding(page, 'house'))?.building as
    { x: number; z: number } | undefined;
  const camp = lm.camps[0];
  const at =
    (x: number, z: number, angle = 0) =>
    async (p: Page) => {
      await hold(p, null);
      await teleport(p, x, z, angle, 300);
      await waitForChunks(p);
      await p.waitForTimeout(1500);
    };
  const list: Scene[] = [{ name: 'start', go: at(lm.home.x, lm.home.z - 4) }];
  if (forest) list.push({ name: 'forest', go: at(forest.x - 14, forest.z - 14, Math.PI / 4) });
  if (jungle) list.push({ name: 'jungle', go: at(jungle.x - 14, jungle.z - 14, Math.PI / 4) });
  if (ruin) list.push({ name: 'ruins', go: at(ruin.x, ruin.z - 14) });
  if (camp) list.push({ name: 'poachers camp', go: at(camp.x, camp.z - 14) });
  list.push({ name: 'Dark Town', go: at(lm.dark.x, lm.dark.z - 30) });
  // Flying on a quetzalcoatlus in the rain, away from the Dark Town's nets (as on the photo).
  list.push({
    name: 'flight in rain',
    go: async (p) => {
      await teleport(p, lm.farm.x, lm.farm.rect.maxZ + 14, Math.PI, 300);
      await waitForChunks(p);
      await weather(p, { kind: 'rain', strength: 1, rainbow: 0 });
      const id = await p.evaluate(
        () =>
          (window.__dino?.state as () => { dinos: { id: number; species: string }[] })().dinos.find(
            (d) => d.species === 'quetzal',
          )?.id,
      );
      await dispatch(p, { type: 'ride', id });
      await hold(p, { forward: 1 });
      await p.waitForTimeout(6000);
      await waitForChunks(p);
    },
  });
  // The same flight, circling over one place: no new chunks to build.
  list.push({
    name: 'flight circling',
    go: async (p) => {
      await hold(p, { forward: 1, turn: 1 });
      await p.waitForTimeout(8000);
      await waitForChunks(p);
      await p.waitForTimeout(2000);
    },
  });
  list.push({
    name: 'farm at night',
    go: async (p) => {
      await hold(p, null);
      await p.waitForTimeout(6000);
      await weather(p, null);
      await skipTime(p, 13 * 25);
      await at(lm.farm.x, lm.farm.z - 10)(p);
    },
  });
  return list;
}

/** A quetzalcoatlus in a pen, to fly on. */
async function prepare(page: Page) {
  const farm = await page.evaluate(() => (window.__dino?.state as () => { farm: object })().farm);
  await give(page, { coins: 999, planks: 999, metal: 999, farm: { ...farm, stars: 2 } });
  await dispatch(page, { type: 'build', kind: 'penMeat', i: 2, j: 2, rot: 0 });
  await dispatch(page, { type: 'caught', species: 'quetzal', color: 'normal', baby: false });
}

async function open(browser: Browser, screen: Screen, level: string, extra = '') {
  const context = await browser.newContext({
    viewport: { width: screen.width, height: screen.height },
    deviceScaleFactor: screen.scale,
  });
  const page = await context.newPage();
  await openGame(page, { quality: level as 'ultra', url: `&nocheck${extra}` });
  await prepare(page);
  await page.waitForTimeout(2000);
  return { page, close: () => context.close() };
}

/** One switch at a time, on top of the level as it is. */
const CHANGES: { name: string; gfx: object; only?: string }[] = [
  { name: 'dpr 1', gfx: { dpr: 1 } },
  { name: 'dpr 2', gfx: { dpr: 2 } },
  { name: 'no post effects', gfx: { effects: false } },
  { name: 'msaa 0', gfx: { msaa: 0 } },
  { name: 'msaa 2', gfx: { msaa: 2 } },
  { name: 'no bloom', gfx: { bloom: false } },
  { name: 'no shadows', gfx: { shadows: false } },
  { name: 'shadow map 2048', gfx: { shadowSize: 2048 } },
  { name: 'shadow map 1024', gfx: { shadowSize: 1024 } },
  { name: 'shadows every 3rd frame', gfx: { shadowEvery: 3 } },
  { name: 'view 210 m', gfx: { view: 210 } },
  { name: 'view 150 m', gfx: { view: 150 } },
  { name: 'flight view ×1', gfx: { flyFactor: 1 }, only: 'flight' },
  { name: 'thicker fog', gfx: { fog: 0.012 } },
  { name: 'no grass', gfx: { grass: false } },
  { name: 'no light shafts', gfx: { shafts: false } },
  { name: 'no rain', gfx: { rain: 0 }, only: 'flight' },
  { name: 'hide ground', gfx: { hide: ['ground'] } },
  { name: 'hide trees and rocks', gfx: { hide: ['trees'] } },
  { name: 'hide ruins', gfx: { hide: ['buildings'] } },
  { name: 'hide near things', gfx: { hide: ['near'] } },
  { name: 'hide water', gfx: { hide: ['water'] } },
  { name: 'hide dinosaurs', gfx: { hide: ['dinos'] } },
  { name: 'hide little life', gfx: { hide: ['wildlife'] } },
  { name: 'hide farm', gfx: { hide: ['farm'] } },
  { name: 'hide sky', gfx: { hide: ['sky'] } },
  { name: 'dpr 1, msaa 0', gfx: { dpr: 1, msaa: 0 } },
  { name: 'dpr 1, msaa 0, shadows 2048', gfx: { dpr: 1, msaa: 0, shadowSize: 2048 } },
];

const fmt = (r: Row) =>
  `| ${r.screen} | ${r.level} | ${r.scene} | ${r.change} | ${r.fps.toFixed(1)} | ${r.frameMs.toFixed(1)} | ${r.cpuMs.toFixed(1)} | ${r.gpuMs.toFixed(1)} | ${r.calls} | ${r.triangles} | ${r.renders.toFixed(1)} | ${r.mpix.toFixed(2)} |`;

async function save(rows: Row[], name: string, note: string) {
  const fs = await nodeFs();
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(rows, null, 1));
  fs.writeFileSync(
    `${OUT}/${name}.md`,
    [
      `# ${name} (${new Date().toISOString().slice(0, 16)})`,
      '',
      note,
      '',
      '| screen | level | scene | change | fps | frame ms | cpu ms | gpu ms | calls | triangles | renders | Mpix |',
      '|---|---|---|---|---|---|---|---|---|---|---|---|',
      ...rows.map(fmt),
      '',
    ].join('\n'),
  );
}

/**
 * Frames are not held to the screen's 60 Hz here: on a strong graphics card every scene would
 * show 60 fps and the cost of each thing would be hidden.
 */
test.use({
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

test.describe('graphics analysis', () => {
  test.skip(!process.env.GFX, 'only on demand: GFX=1');
  test.describe.configure({ mode: 'serial' });

  test('screens × levels × scenes', async ({ browser }) => {
    test.setTimeout(3_600_000);
    const rows: Row[] = [];
    let timer = false;
    for (const screen of QUICK ? [PARENT] : SCREENS) {
      for (const level of ['ultra', 'high', 'low']) {
        const { page, close } = await open(browser, screen, level);
        timer ||= await page.evaluate(() => (window.__dino?.gfxTimer as () => boolean)());
        for (const s of await scenes(page)) {
          await s.go(page);
          const m = await measure(page, QUICK ? 1500 : 3000);
          rows.push({ screen: screen.name, level, scene: s.name, change: '-', ...m });
          console.log(fmt(rows[rows.length - 1]!));
        }
        await close();
      }
    }
    await save(
      rows,
      'levels',
      `Graphics card timer: ${timer ? 'yes' : 'no (gpu ms is 0)'}. Built as the site? ${process.env.E2E_BASE_URL ?? 'dev server'}.`,
    );
    expect(rows.length).toBeGreaterThan(0);
  });

  test('the parent screen at "Beautiful": one switch at a time', async ({ browser }) => {
    test.setTimeout(3_600_000);
    const rows: Row[] = [];
    const { page, close } = await open(browser, PARENT, 'ultra');
    for (const s of await scenes(page)) {
      await s.go(page);
      const base = await measure(page, 2500);
      rows.push({
        screen: PARENT.name,
        level: 'ultra',
        scene: s.name,
        change: 'as it is',
        ...base,
      });
      console.log(fmt(rows[rows.length - 1]!));
      for (const c of CHANGES) {
        if (c.only && !s.name.startsWith(c.only)) continue;
        if (QUICK && rows.length > 12) break;
        await setGfx(page, c.gfx);
        // New shaders (shadows on or off) or a new resolution: let it settle.
        await page.waitForTimeout(1500);
        const m = await measure(page, 2500);
        rows.push({ screen: PARENT.name, level: 'ultra', scene: s.name, change: c.name, ...m });
        console.log(fmt(rows[rows.length - 1]!));
      }
      await setGfx(page, {});
      await page.waitForTimeout(1000);
    }
    await close();
    // Without preserveDrawingBuffer (needs a new page).
    const plain = await open(browser, PARENT, 'ultra', '&pdb=0');
    for (const s of (await scenes(plain.page)).slice(0, 2)) {
      await s.go(plain.page);
      const m = await measure(plain.page, 2500);
      rows.push({
        screen: PARENT.name,
        level: 'ultra',
        scene: s.name,
        change: 'no preserveDrawingBuffer',
        ...m,
      });
    }
    await plain.close();
    await save(rows, 'switches', 'Each row: one change on top of "Beautiful" as it is.');
    expect(rows.length).toBeGreaterThan(0);
  });
  test('processor profile: standing, flying, arriving', async ({ browser }) => {
    test.skip(!process.env.GFX_PROFILE, 'GFX_PROFILE=1');
    test.setTimeout(900_000);
    const { page, close } = await open(browser, PARENT, 'ultra');
    const all = await scenes(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
    const out: string[] = ['# Processor profile (parent screen, ultra)', ''];
    const profile = async (name: string, run: () => Promise<void>) => {
      await cdp.send('Profiler.start');
      await run();
      const { profile: p } = (await cdp.send('Profiler.stop')) as {
        profile: {
          nodes: {
            id: number;
            callFrame: { functionName: string; url: string; lineNumber: number };
          }[];
          samples: number[];
          timeDeltas: number[];
        };
      };
      const byId = new Map(p.nodes.map((n) => [n.id, n.callFrame]));
      const self = new Map<string, number>();
      let total = 0;
      p.samples.forEach((id, i) => {
        const f = byId.get(id);
        const dt = (p.timeDeltas[i] ?? 0) / 1000;
        total += dt;
        if (!f) return;
        const file = f.url.split('/').pop()?.split('?')[0] ?? '';
        const key = `${f.functionName || '(anonymous)'} ${file}:${f.lineNumber + 1}`;
        self.set(key, (self.get(key) ?? 0) + dt);
      });
      const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30);
      out.push(
        `## ${name} (${(total / 1000).toFixed(1)} s sampled)`,
        '',
        '| self ms | % | function |',
        '|---|---|---|',
      );
      for (const [k, v] of top)
        out.push(`| ${v.toFixed(0)} | ${((v / total) * 100).toFixed(1)} | ${k} |`);
      out.push('');
    };
    const go = (n: string) => all.find((x) => x.name === n);
    await go('Dark Town')?.go(page);
    await profile('standing in Dark Town', () => page.waitForTimeout(4000));
    await profile('arriving at the poachers camp', async () => {
      await go('poachers camp')?.go(page);
    });
    await go('flight in rain')?.go(page);
    await profile('flying forward in rain', () => page.waitForTimeout(5000));
    await hold(page, { forward: 1, turn: 1 });
    await page.waitForTimeout(6000);
    await profile('flying in circles in rain', () => page.waitForTimeout(5000));
    await hold(page, null);
    await go('farm at night')?.go(page);
    await page.waitForTimeout(3000);
    await profile('standing at the farm at night', () => page.waitForTimeout(5000));
    await close();
    const fs = await nodeFs();
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(`${OUT}/profile.md`, out.join('\n'));
  });
});
