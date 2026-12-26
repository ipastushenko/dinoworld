/**
 * The robot plays the whole game, from a new game to the trophy, on a few worlds.
 * Only on demand (it takes minutes):  npm run playthrough
 * The reports go to notes/playthrough/ (not in git).
 */
import { describe, expect, it } from 'vitest';

import { Bot, type Report } from './playthrough/bot';

declare const process: { env: Record<string, string | undefined> };

const ON = Boolean(process.env.PLAYTHROUGH);

interface Fs {
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
  readdirSync: (path: string) => string[];
  unlinkSync: (path: string) => void;
}
/** Node's file system, loaded only when the robot runs (the project has no Node types). */
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;
const SEEDS = (process.env.PLAYTHROUGH_SEEDS ?? '7919,101,2024')
  .split(',')
  .map(Number)
  .filter((n) => Number.isFinite(n));
/** Give up after this much play (the robot is stuck somewhere). */
const LIMIT = 4 * 3600;
const OUT = 'notes/playthrough';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

function summary(r: Report): string {
  const lines = [
    `## World ${r.seed}: ${r.finished ? 'finished 🏆' : 'NOT finished'} in ${mmss(r.played)}`,
    `forest ${mmss(r.forest)}, thinking in menus and puzzles ${mmss(r.thinking)}`,
    '',
    '| time | what | 🪙 | 💉 | 🪵 | 🔩 | dinos | kinds | buildings | happy | rare | visitors |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...r.milestones.map((m) => {
      const s = m.state;
      return `| ${mmss(m.at)} | ${m.what} | ${s.coins} | ${s.darts} | ${s.planks} | ${s.metal} | ${s.stats.dinos}/${s.dinos} | ${s.stats.species} | ${s.stats.buildings} | ${s.stats.happy} | ${s.stats.rare} | ${s.stats.visitors} |`;
    }),
    '',
    '**Time by task (minutes):** ' +
      Object.entries(r.taskTime)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${(v / 60).toFixed(1)}`)
        .join(', '),
    '',
    '**Counts:** ' +
      Object.entries(r.counts)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([k, v]) => `${k} ${v}`)
        .join(', '),
    '',
    farmCare(r),
    '',
    `**Lost labs opened:** ${r.labs.opened}${r.labs.kinds.length > 0 ? ` (${r.labs.kinds.join(', ')})` : ''}.`,
    `**Diary pages found:** ${r.pages} of 16.`,
    `**Mystery places solved:** ${r.places}.`,
    `**Photos for photo quests:** ${r.photos}.`,
    '',
    `**Spent spare coins on:** outfit ${r.spent.outfit.join(', ') || '-'}; grand ${r.spent.grand.join(', ') || '-'}; collections ${r.spent.collections.join(', ') || '-'}; coins at the end ${r.spent.coinsEnd}.`,
    '',
    '**Troubles:**',
    ...summarise(r.troubles).map((t) => `- ${t}`),
    '',
  ];
  return lines.join('\n');
}

/** The new farm tools: signs over pens, moving dinosaurs and buildings, metal and land. */
function farmCare(r: Report): string {
  const c = (k: string) => r.counts[k] ?? 0;
  const signs = ['food', 'water', 'sad', 'room']
    .filter((k) => c(`sign ${k} fixed`) > 0)
    .map(
      (k) =>
        `${k} ${c(`sign ${k} fixed`)}× ~${mmss(c(`sign ${k} seconds`) / c(`sign ${k} fixed`))}`,
    );
  const edge = Object.entries(r.counts)
    .filter(([k]) => k.startsWith('moved a ') && k.endsWith(' to the edge'))
    .reduce((a, [, v]) => a + v, 0);
  return [
    '**Farm care:**',
    `signs over pens fixed (count, average time up): ${signs.join(', ') || '-'};`,
    `dinosaurs moved to friends ${c('moved a dinosaur to friends')} (happiness +${c('happiness gained by moving')}), out of a full pen for a baby ${c('moved a dinosaur to make room for a baby')};`,
    `buildings moved to the edge ${edge}, room made that way ${c('made room by moving buildings')};`,
    `metal bought ${c('bought metal')}×3, land bought ${c('bought land')}, no room left ${Object.entries(
      r.counts,
    )
      .filter(([k]) => k.startsWith('no room '))
      .reduce((a, [, v]) => a + v, 0)}×.`,
  ].join(' ');
}

/** The same trouble many times becomes one line with a count. */
function summarise(list: Report['troubles']): string[] {
  const by = new Map<string, number[]>();
  for (const t of list) by.set(t.what, [...(by.get(t.what) ?? []), t.at]);
  return [...by.entries()].map(
    ([what, at]) => `${what} — ${at.length}× (first at ${mmss(at[0] ?? 0)})`,
  );
}

describe.skipIf(!ON)('playthrough robot', () => {
  it('plays the whole game on several worlds', async () => {
    const { mkdirSync, writeFileSync, readdirSync, unlinkSync } = await nodeFs();
    mkdirSync(OUT, { recursive: true });
    // Old saves of these worlds go, or the tour would mix two different games.
    for (const f of readdirSync(OUT))
      if (SEEDS.some((seed) => f.startsWith(`save-${seed}-`))) unlinkSync(`${OUT}/${f}`);
    const parts: string[] = ['# Robot playthrough', ''];
    for (const seed of SEEDS) {
      const bot = new Bot(seed);
      const report = bot.play(LIMIT);
      writeFileSync(`${OUT}/robot-${seed}.json`, JSON.stringify(report, null, 1));
      bot.saves.forEach((save, n) => {
        const name =
          save.label
            .replace('⭐ ', 'star-')
            .replace(/[^a-z0-9]+/gi, '-')
            .replace(/^-|-$/g, '') || 'moment';
        writeFileSync(`${OUT}/save-${seed}-${String(n).padStart(2, '0')}-${name}.txt`, save.text);
      });
      parts.push(summary(report));
      console.log(summary(report));
    }
    writeFileSync(`${OUT}/robot.md`, parts.join('\n'));
    expect(SEEDS.length).toBeGreaterThan(0);
  }, 3_600_000);
});
