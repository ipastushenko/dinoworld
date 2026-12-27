import { describe, expect, it } from 'vitest';

import { gameReducer, newGame } from '@/game/game';
import { MAP_NOTES, mapOf, nextNote, readMap } from '@/game/maps';
import { createRng } from '@/game/rng';
import { decodeSave, encodeSave } from '@/game/save';
import { actionFor } from '@/game/simActions';
import type { Building, ChunkData } from '@/game/world3d/chunk';
import { createSim, nearestInteraction, NO_INPUT, stepSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const world = createWorld(7919);
const chunks: ChunkData[] = [];
for (let cx = -12; cx <= 12; cx++)
  for (let cz = -12; cz <= 12; cz++) chunks.push(world.chunk(cx, cz));
const rooms = chunks.flatMap((c) => c.buildings).filter((b) => b.kind !== 'house');

const inside = (b: Building, p: { x: number; z: number }) =>
  Math.abs(p.x - b.x) < b.w / 2 - 0.3 && Math.abs(p.z - b.z) < b.d / 2 - 0.3;

describe("Tom's maps", () => {
  it('give their notes in order, each map once; reading it again only reminds', () => {
    let s = newGame(1);
    expect(s.maps).toEqual({});
    s = readMap(s, 'center:a/m');
    s = readMap(s, 'lab:b/m');
    expect(s.maps).toEqual({ 1: 'center:a/m', 2: 'lab:b/m' });
    expect(s.message?.key).toBe('msg.map.found');
    const again = readMap(s, 'center:a/m');
    expect(again.maps).toBe(s.maps);
    expect(again.message?.key).toBe('msg.map.again');
    for (let i = 3; i <= MAP_NOTES; i++) s = readMap(s, `center:${i}/m`);
    expect(nextNote(s.maps)).toBeNull();
    expect(s.message?.key).toBe('msg.map.done');
  });

  it('hang in every station and lab, inside, on a wall that stands, away from crates and piles', () => {
    expect(rooms.length).toBeGreaterThan(3);
    for (const b of rooms) {
      const m = mapOf(b)!;
      expect(inside(b, m)).toBe(true);
      // The wall behind the map is there.
      const wall = b.walls.some(
        (w) =>
          m.wallX >= w.minX - 0.35 && m.wallX <= w.maxX + 0.35 && m.z >= w.minZ && m.z <= w.maxZ,
      );
      expect(wall).toBe(true);
      const chunk = chunks.find((c) => c.buildings.includes(b))!;
      for (const p of [...chunk.boxes, ...chunk.debris, ...chunk.pages, ...chunk.flasks]) {
        if (inside(b, p)) expect(Math.hypot(p.x - m.x, p.z - m.z)).toBeGreaterThan(1.2);
      }
    }
    // Old houses (ruins) have none.
    const house = chunks.flatMap((c) => c.buildings).find((b) => b.kind === 'house')!;
    expect(mapOf(house)).toBeNull();
  });

  it('is read with E', () => {
    const b = rooms[0]!;
    const m = mapOf(b)!;
    let sim = createSim(world);
    sim = { ...sim, hero: { ...sim.hero, x: m.x, z: m.z } };
    expect(nearestInteraction(world, sim)?.kind).toBe('map');
    const r = stepSim(world, sim, { ...NO_INPUT, interact: true }, 0.05, createRng(1));
    const event = r.events.find((e) => e.type === 'map');
    expect(event).toEqual({ type: 'map', id: m.id });
    const game = gameReducer(newGame(7919), actionFor(event!));
    expect(game.maps[1]).toBe(m.id);
  });

  it('old saves get no maps read', () => {
    const game = newGame(3);
    const data = JSON.parse(encodeSave(game, createSim(createWorld(3)), 5)) as {
      game: Record<string, unknown>;
    };
    delete data.game.maps;
    expect(decodeSave(JSON.stringify(data))?.game.maps).toEqual({});
  });
});
