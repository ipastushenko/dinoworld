import { expect, test, type Page } from '@playwright/test';

/**
 * The playthrough robot in the real game, with the real 3D world on the screen — only on
 * demand, it is long:
 *   docker compose run --rm -e ROBOT_LIVE=1 e2e npx playwright test robotLive
 * Settings (environment): ROBOT_SEED (7919), ROBOT_SPEED (4; 1 = real time), ROBOT_QUALITY
 * (low | high | ultra), ROBOT_STARS (stop at this many stars, 3; 7 = to the trophy),
 * ROBOT_MINUTES (real minutes at most, 25), ROBOT_SHOT (a picture every N game seconds, 60).
 * Pictures, a video and the report go to notes/playthrough/live-<seed>/ (not in git).
 */

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
  copyFileSync: (from: string, to: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

const env = process.env;
const SEED = Number(env.ROBOT_SEED ?? '7919');
const SPEED = Number(env.ROBOT_SPEED ?? '4');
const QUALITY = env.ROBOT_QUALITY ?? 'low';
const STARS = Number(env.ROBOT_STARS ?? '3');
const MINUTES = Number(env.ROBOT_MINUTES ?? '25');
const SHOT_EVERY = Number(env.ROBOT_SHOT ?? '60');
const OUT = `notes/playthrough/live-${SEED}${SPEED === 1 ? '-realtime' : ''}`;
/** Standing still this long (game seconds) while walking somewhere is "stuck". */
const STUCK_SECONDS = 20;

interface Look {
  played: number;
  forest: number;
  stars: number;
  finished: boolean;
  milestones: { at: number; what: string }[];
  troubles: { at: number; what: string }[];
  doing: string;
  hero: { x: number; z: number };
  screen: string;
  time: number;
  fps: number;
  errors: number;
}

const look = (page: Page): Promise<Look> =>
  page.evaluate(() => {
    const d = window.__dino ?? {};
    const bot = (
      d.bot as () => {
        report: Omit<Look, 'doing' | 'hero' | 'screen' | 'time' | 'fps' | 'errors' | 'stars'>;
        doing: string;
      }
    )();
    const sim = (d.sim as () => { hero: { x: number; z: number }; time: number })();
    const state = (d.state as () => { farm: { stars: number }; screen: string })();
    const w = window as unknown as { __fps?: number };
    return {
      played: bot.report.played,
      forest: bot.report.forest,
      finished: bot.report.finished,
      milestones: bot.report.milestones.map((m) => ({ at: m.at, what: m.what })),
      troubles: bot.report.troubles,
      doing: bot.doing,
      hero: { x: sim.hero.x, z: sim.hero.z },
      screen: state.screen,
      time: sim.time,
      stars: state.farm.stars,
      fps: w.__fps ?? 0,
      errors: 0,
    };
  });

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

test.use({ video: env.ROBOT_LIVE ? 'on' : 'off', viewport: { width: 1280, height: 800 } });

test('the robot plays the real game on the screen', async ({ page }) => {
  test.skip(!env.ROBOT_LIVE, 'only on demand: ROBOT_LIVE=1');
  test.setTimeout((MINUTES + 5) * 60_000);
  const fs = await nodeFs();
  fs.mkdirSync(OUT, { recursive: true });
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  // A frame counter: frames per second over the last second.
  await page.addInitScript(() => {
    const w = window as unknown as { __fps?: number };
    let frames = 0;
    let since = performance.now();
    const tick = (now: number) => {
      frames++;
      if (now - since >= 1000) {
        w.__fps = (frames * 1000) / (now - since);
        frames = 0;
        since = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.goto(`/?bot&speed=${SPEED}&quality=${QUALITY}&seed=${SEED}`);
  await page.waitForFunction(() => typeof window.__dino?.bot === 'function', null, {
    timeout: 90_000,
  });

  const lines: string[] = [];
  const fpsLog: { at: number; fps: number; doing: string }[] = [];
  const stuck: { at: number; doing: string; x: number; z: number; shot: string }[] = [];
  let seen = 0;
  let nextShot = 0;
  let shots = 0;
  let still = { x: 0, z: 0, since: 0, doing: '' };
  const shot = async (name: string) => {
    const file = `${String(shots++).padStart(3, '0')}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`;
    await page.screenshot({ path: `${OUT}/${file}` });
    return file;
  };

  const end = Date.now() + MINUTES * 60_000;
  let now = await look(page);
  while (Date.now() < end && !now.finished && now.stars < STARS) {
    await page.waitForTimeout(1000);
    now = await look(page);
    fpsLog.push({ at: now.played, fps: now.fps, doing: now.doing });
    // New moments: a picture each (stars, camps, first kinds, the Dark Town).
    for (const m of now.milestones.slice(seen)) {
      const file = await shot(m.what);
      lines.push(`- ${mmss(m.at)} ${m.what} — ${file}`);
    }
    seen = now.milestones.length;
    if (now.played >= nextShot) {
      await shot(`t${Math.round(now.played)}-${now.doing}`);
      nextShot = now.played + SHOT_EVERY;
    }
    // Stuck: standing in one place while walking somewhere.
    const moved = Math.hypot(now.hero.x - still.x, now.hero.z - still.z) > 1.5;
    if (moved || now.doing !== still.doing || now.screen !== 'forest') {
      still = { x: now.hero.x, z: now.hero.z, since: now.forest, doing: now.doing };
    } else if (now.forest - still.since > STUCK_SECONDS) {
      const file = await shot(`stuck-${now.doing}`);
      stuck.push({ at: now.played, doing: now.doing, x: now.hero.x, z: now.hero.z, shot: file });
      still.since = now.forest;
    }
  }

  const fpsValues = fpsLog.map((f) => f.fps).filter((f) => f > 0);
  const avg = fpsValues.reduce((a, b) => a + b, 0) / Math.max(1, fpsValues.length);
  const low = fpsLog.filter((f) => f.fps > 0 && f.fps < 40);
  const report = [
    `# The robot in the real game: world ${SEED}`,
    '',
    `Speed ×${SPEED}, graphics ${QUALITY}. Played ${mmss(now.played)} of game time (forest ${mmss(now.forest)}), stars ${now.stars}${now.finished ? ', trophy 🏆' : ''}.`,
    '',
    `**FPS:** average ${avg.toFixed(1)}, lowest ${Math.min(...fpsValues, 999).toFixed(1)}; below 40 for ${low.length} s${low.length ? ` (while ${[...new Set(low.map((l) => l.doing))].join(', ')})` : ''}.`,
    '',
    '**Moments:**',
    ...lines,
    '',
    `**Stuck (standing over ${STUCK_SECONDS} s while walking somewhere):** ${stuck.length || 'none'}`,
    ...stuck.map(
      (s) => `- ${mmss(s.at)} ${s.doing} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)} — ${s.shot}`,
    ),
    '',
    '**The robot’s own troubles:**',
    ...now.troubles.map((t) => `- ${mmss(t.at)} ${t.what}`),
    '',
    `**Errors in the console:** ${errors.length ? '' : 'none'}`,
    ...[...new Set(errors)].slice(0, 20).map((e) => `- ${e}`),
    '',
  ].join('\n');
  fs.writeFileSync(`${OUT}/report.md`, report);
  fs.writeFileSync(`${OUT}/fps.json`, JSON.stringify(fpsLog));
  console.log(report);
  await page.close();
  const video = page.video();
  if (video) fs.copyFileSync(await video.path(), `${OUT}/video.webm`);
  expect(errors).toEqual([]);
});
