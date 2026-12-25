import { describe, expect, it } from 'vitest';

import { DIARY_PAGES, nextPage, pageWaits, pickPage } from '@/game/diary';
import { gameReducer, newGame } from '@/game/game';
import { createRng } from '@/game/rng';
import { decodeSave, encodeSave } from '@/game/save';
import { actionFor } from '@/game/simActions';
import { PAGE_CHANCE, type ChunkData } from '@/game/world3d/chunk';
import { createSim, nearestInteraction, NO_INPUT, stepSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const world = createWorld(7919);
const chunks: ChunkData[] = [];
for (let cx = -8; cx <= 8; cx++) for (let cz = -8; cz <= 8; cz++) chunks.push(world.chunk(cx, cz));

describe('the diary of the lost expedition', () => {
  it('gives the pages in story order, whatever spot comes first, once per spot', () => {
    let s = newGame(1);
    expect(s.diary).toEqual({});
    s = pickPage(s, 'house:a/p');
    s = pickPage(s, 'lab:b/p');
    expect(s.diary).toEqual({ 1: 'house:a/p', 2: 'lab:b/p' });
    expect(s.message?.key).toBe('msg.diary.found');
    // The same spot gives nothing more.
    expect(pickPage(s, 'house:a/p')).toBe(s);
    expect(pageWaits(s.diary, 'house:a/p')).toBe(false);
    expect(pageWaits(s.diary, 'house:c/p')).toBe(true);
    for (let i = 3; i <= DIARY_PAGES; i++) s = pickPage(s, `house:${i}/p`);
    expect(Object.keys(s.diary)).toHaveLength(DIARY_PAGES);
    expect(nextPage(s.diary)).toBeNull();
    expect(s.message?.key).toBe('msg.diary.done');
    // A full diary: no more pages anywhere.
    expect(pageWaits(s.diary, 'house:new/p')).toBe(false);
    expect(pickPage(s, 'house:new/p')).toBe(s);
  });

  it('lies in every lost lab and in about two of five old houses', () => {
    const buildings = chunks.flatMap((c) => c.buildings);
    const pages = new Set(chunks.flatMap((c) => c.pages.map((p) => p.id)));
    const labs = buildings.filter((b) => b.kind === 'lab');
    expect(labs.length).toBeGreaterThan(0);
    for (const lab of labs) expect(pages.has(`${lab.id}/p`)).toBe(true);
    const houses = buildings.filter((b) => b.kind === 'house');
    const share = houses.filter((b) => pages.has(`${b.id}/p`)).length / houses.length;
    expect(share).toBeGreaterThan(PAGE_CHANCE - 0.12);
    expect(share).toBeLessThan(PAGE_CHANCE + 0.12);
    // Plenty of pages around for the whole story.
    expect(pages.size).toBeGreaterThan(DIARY_PAGES * 2);
  });

  it('is picked up with E, then that spot is not offered again', () => {
    const chunk = chunks.find((c) => c.pages.length > 0)!;
    const page = chunk.pages[0]!;
    let sim = createSim(world);
    sim = { ...sim, hero: { ...sim.hero, x: page.x + 0.5, z: page.z } };
    expect(nearestInteraction(world, sim)).toEqual({ kind: 'page', id: page.id });
    const r = stepSim(world, sim, { ...NO_INPUT, interact: true }, 0.05, createRng(1));
    const event = r.events.find((e) => e.type === 'page');
    expect(event).toEqual({ type: 'page', id: page.id });
    let game = newGame(7919);
    game = gameReducer(game, actionFor(event!));
    expect(game.diary[1]).toBe(page.id);
    expect(nearestInteraction(world, sim, undefined, {}, game.diary)?.kind).not.toBe('page');
  });

  it('old saves get an empty diary', () => {
    const game = newGame(3);
    const text = encodeSave(game, createSim(createWorld(3)), 5);
    const data = JSON.parse(text) as { game: Record<string, unknown> };
    delete data.game.diary;
    expect(decodeSave(JSON.stringify(data))?.game.diary).toEqual({});
  });
});
