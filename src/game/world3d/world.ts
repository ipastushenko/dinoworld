import { findBridges, type Bridge } from '@/game/world3d/bridges';
import { campLayout, type CampLayout } from '@/game/world3d/camp';
import {
  chunkKey,
  chunkOf,
  CHUNK_SIZE,
  generateChunk,
  generateFeatures,
  landmarkZones,
  MUSEUM_REACH,
  type Building,
  type ChunkData,
  type ChunkFeatures,
  type WorldContext,
} from '@/game/world3d/chunk';
import { digSpotsOf, type DigSpot } from '@/game/world3d/digSpots';
import {
  dist,
  distToSegment,
  rectOverlapsCircle,
  smoothstep,
  type Circle,
  type Rect,
  type Vec2,
} from '@/game/world3d/geometry';
import { labSites, type LabSite } from '@/game/world3d/labs';
import {
  createLandmarks,
  FARM_GROW_MAX,
  FARM_HALF_MAX,
  grownPlot,
  type Landmarks,
  type Segment,
} from '@/game/world3d/landmarks';
import { hillMiddle, MINE_FLAT, mineRect, mineSites, type MineSite } from '@/game/world3d/mines';
import { museumSolids } from '@/game/world3d/museumFront';
import { mysterySites, type MysterySite } from '@/game/world3d/mystery';
import { createTerrainNoise, WATER_LEVEL, type Biome, type BiomeMix } from '@/game/world3d/noise';
import { portalMap, PORTAL_RADIUS, type PortalMap } from '@/game/world3d/portals';
import type { Volcano } from '@/game/world3d/volcanoes';
import { wonderAt, wonderCells, type Wonder, type WonderContext } from '@/game/world3d/wonders';

export const CAMP_RADIUS = 1.8;

export interface World {
  seed: number;
  landmarks: Landmarks;
  height: (x: number, z: number) => number;
  /** Biome at a point; pass the height if it is already known. */
  biome: (x: number, z: number, h?: number) => Biome;
  /** The biome and its neighbour near a border, for colours and plants (not for the game). */
  biomeMix: (x: number, z: number, h?: number) => BiomeMix;
  chunk: (cx: number, cz: number) => ChunkData;
  /** Chunks whose area is within `r` metres of the point. */
  chunksNear: (p: Vec2, r: number) => ChunkData[];
  /** A chunk only if it is made already (nothing is made, nothing moves in the cache). */
  chunkMade: (cx: number, cz: number) => ChunkData | undefined;
  /** Solid things within `r` metres. */
  solidsNear: (p: Vec2, r: number) => { circles: Circle[]; rects: Rect[] };
  /** The building whose walls surround the point, if any. */
  buildingAt: (p: Vec2) => Building | null;
  roadDistance: (p: Vec2) => number;
  /** The research camp at home: its tents, fence and the rest. */
  camp: CampLayout;
  /** The lost labs of this world (worked out once, on first use). */
  labs: () => LabSite[];
  /** The mystery places of this world (bones, stones, camps, nests). */
  mysteries: () => MysterySite[];
  /** The portal arches of the ancient people (the first by the museum; the rest square by
   * square, as they are asked for). */
  portals: PortalMap;
  /** Where digs can open (worked out once, on first use). */
  digSpots: () => DigSpot[];
  /** Bridges where the roads cross rivers (worked out once, on first use). */
  bridges: () => Bridge[];
  /** Volcano mountains in a square of half side `r` around a point. */
  volcanoes: (x: number, z: number, r: number) => Volcano[];
  /** The big forms of the places (a great oak, pillars, an arch...) reaching within `r`. */
  wonders: (x: number, z: number, r: number) => Wonder[];
  /** The mines of this world, the nearest to home first. */
  mines: MineSite[];
  /** The mine whose hill (or its mouth) covers the point, if any. */
  mineAt: (p: Vec2) => MineSite | null;
}

const CHUNK_CACHE = 160;

export function createWorld(seed: number): World {
  const noise = createTerrainNoise(seed);
  const landmarks = createLandmarks(seed);

  // Road segments bucketed by chunk (with a margin) for fast lookups.
  const roadBuckets = new Map<string, Segment[]>();
  for (const seg of landmarks.segments) {
    const [a, b] = seg;
    const margin = 12;
    for (
      let cx = chunkOf(Math.min(a.x, b.x) - margin);
      cx <= chunkOf(Math.max(a.x, b.x) + margin);
      cx++
    ) {
      for (
        let cz = chunkOf(Math.min(a.z, b.z) - margin);
        cz <= chunkOf(Math.max(a.z, b.z) + margin);
        cz++
      ) {
        const k = chunkKey(cx, cz);
        const list = roadBuckets.get(k) ?? [];
        list.push(seg);
        roadBuckets.set(k, list);
      }
    }
  }
  const segmentsNear = (cx: number, cz: number) => roadBuckets.get(chunkKey(cx, cz)) ?? [];
  const roadDistance = (p: Vec2) => {
    let best = Infinity;
    for (const [a, b] of segmentsNear(chunkOf(p.x), chunkOf(p.z)))
      best = Math.min(best, distToSegment(p, a, b));
    return best;
  };

  // The mines' hills stand on flattened ground, clear of trees, buildings and the rest.
  const mines = mineSites(
    seed,
    noise,
    landmarks.home,
    landmarks.segments,
    landmarkZones(landmarks),
  );
  const mineZones: Circle[] = mines.map((m) => ({ ...hillMiddle(m), r: MINE_FLAT }));
  const clear = [...landmarkZones(landmarks), ...mineZones];
  // The portal arches, away from the labs and the mystery places (which stay where they always
  // were); their levelled steps and the ground they keep clear come with the chunks' features.
  const portals = portalMap({
    seed,
    noise,
    landmarks,
    zones: clear,
    labs: () => labSites(seed, noise, landmarks, clear),
    mysteries: () => mysterySites(seed, noise, landmarks, clear),
  });

  const zones: (Circle & { level: number })[] = [
    { x: landmarks.home.x, z: landmarks.home.z, r: landmarks.home.half * 1.6 + 8, level: 2 },
    { x: landmarks.farm.x, z: landmarks.farm.z, r: FARM_HALF_MAX * 1.45, level: 2 },
    { x: landmarks.dark.x, z: landmarks.dark.z, r: landmarks.dark.half * 1.6 + 4, level: 0 },
    // The yard before the Dark Town gate, where the chief's guards stand: dry and even.
    { x: landmarks.dark.gate.x - 24, z: landmarks.dark.gate.z, r: 26, level: 0 },
    ...landmarks.camps.map((c) => ({ x: c.x, z: c.z, r: 9, level: 0 })),
    { x: landmarks.museum.x, z: landmarks.museum.z, r: MUSEUM_REACH, level: 0 },
  ].map((z) => ({ ...z, level: z.level || Math.max(1.5, Math.min(noise.base(z.x, z.z), 14)) }));
  mines.forEach((m, i) => {
    const c = mineZones[i];
    if (c) zones.push({ ...c, r: MINE_FLAT - 3, level: m.floor });
  });

  const featureCache = new Map<string, ChunkFeatures>();
  const features = (cx: number, cz: number) => {
    const k = chunkKey(cx, cz);
    let f = featureCache.get(k);
    if (!f) {
      f = generateFeatures(ctx, cx, cz);
      featureCache.set(k, f);
    }
    return f;
  };

  // The flattened spots of a chunk and its 8 neighbours, in the same order as before, kept
  // under a number key: the height is asked for very often.
  const flatsCache = new Map<number, ChunkFeatures['flat']>();
  const flatsNear = (cx: number, cz: number): ChunkFeatures['flat'] => {
    const key = (cx + 50_000) * 100_000 + (cz + 50_000);
    let list = flatsCache.get(key);
    if (!list) {
      list = [];
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) list.push(...features(cx + dx, cz + dz).flat);
      if (flatsCache.size > 4000) flatsCache.clear();
      flatsCache.set(key, list);
    }
    return list;
  };

  const height = (x: number, z: number): number => {
    let h = noise.base(x, z);
    const p = { x, z };
    const road = roadDistance(p);
    if (road < 7) {
      // Over a river the road is held up only under the bridge's deck: water on both sides.
      const river = h < WATER_LEVEL + 0.8 ? noise.river(x, z) : null;
      // (blended where the river fades: a sudden switch left a wall under the water)
      const held = river ? smoothstep(0.2, 0.4, river.k) : 0;
      const k =
        smoothstep(7, 2.5, road) + (smoothstep(3.4, 2.3, road) - smoothstep(7, 2.5, road)) * held;
      h += (Math.max(WATER_LEVEL + 0.8, Math.min(h, 12)) - h) * k;
    }
    for (const zone of zones) {
      const d = dist(zone, p);
      if (d < zone.r + 9) h = zone.level + (h - zone.level) * smoothstep(zone.r, zone.r + 9, d);
    }
    for (const f of flatsNear(chunkOf(x), chunkOf(z))) {
      const d = dist(f, p);
      if (d < f.r + 7) h = f.level + (h - f.level) * smoothstep(f.r, f.r + 7, d);
    }
    return h;
  };

  // The big forms of the places (wonders.ts), one chance per square of the world.
  const wonderZones = [...clear, { x: landmarks.museum.x, z: landmarks.museum.z, r: MUSEUM_REACH }];
  const mysteries = mysterySites(seed, noise, landmarks, clear);
  const wonderCtx: WonderContext = {
    seed,
    noise,
    height,
    roadDistance,
    zones: wonderZones,
    busy: (x, z, r) => {
      for (let cx = chunkOf(x - r); cx <= chunkOf(x + r); cx++)
        for (let cz = chunkOf(z - r); cz <= chunkOf(z + r); cz++)
          for (const f of features(cx, cz).flat) if (dist(f, { x, z }) < r + f.r) return true;
      // (an arch's own step is small: its whole ground is kept clear)
      if (portals.near(x, z, r + PORTAL_RADIUS + 6).length > 0) return true;
      return mysteries.some((m) => dist(m, { x, z }) < r + 12);
    },
  };
  const wonderCache = new Map<string, Wonder | null>();
  const wonderOf = (ix: number, iz: number): Wonder | null => {
    const k = `${ix},${iz}`;
    if (!wonderCache.has(k)) wonderCache.set(k, wonderAt(wonderCtx, ix, iz));
    return wonderCache.get(k) ?? null;
  };
  const wonders = (x: number, z: number, r: number): Wonder[] => {
    const out: Wonder[] = [];
    for (const [ix, iz] of wonderCells(x - r, z - r, x + r, z + r)) {
      const w = wonderOf(ix, iz);
      if (w && dist(w, { x, z }) < r + w.reach) out.push(w);
    }
    return out;
  };

  const ctx: WorldContext = {
    seed,
    noise,
    landmarks,
    height,
    segmentsNear,
    wonders,
    zones: clear,
    portals,
  };

  const chunkCache = new Map<string, ChunkData>();
  const chunk = (cx: number, cz: number): ChunkData => {
    const k = chunkKey(cx, cz);
    const cached = chunkCache.get(k);
    if (cached) {
      chunkCache.delete(k);
      chunkCache.set(k, cached);
      return cached;
    }
    const data = generateChunk(ctx, features(cx, cz));
    chunkCache.set(k, data);
    if (chunkCache.size > CHUNK_CACHE) {
      const oldest = chunkCache.keys().next().value;
      if (oldest !== undefined) chunkCache.delete(oldest);
    }
    return data;
  };

  const chunkMade = (cx: number, cz: number) => chunkCache.get(chunkKey(cx, cz));

  const chunksNear = (p: Vec2, r: number) => {
    const out: ChunkData[] = [];
    for (let cx = chunkOf(p.x - r); cx <= chunkOf(p.x + r); cx++) {
      for (let cz = chunkOf(p.z - r); cz <= chunkOf(p.z + r); cz++) out.push(chunk(cx, cz));
    }
    return out;
  };

  // The museum's front: its steps and portico are walked on, its walls and columns are not.
  const museumFront = museumSolids(landmarks.museum);
  const landmarkCircles: Circle[] = [
    ...landmarks.camps.map((c) => ({ x: c.x, z: c.z, r: CAMP_RADIUS })),
    ...museumFront.circles,
  ];
  const camp = campLayout(landmarks.home);
  const landmarkRects: Rect[] = [...camp.rects, landmarks.dark.rect, ...museumFront.rects];

  const solidsNear = (p: Vec2, r: number) => {
    const circles: Circle[] = [];
    const rects: Rect[] = [];
    for (const c of chunksNear(p, r)) {
      for (const s of c.solidCircles)
        if (Math.abs(s.x - p.x) < r + s.r && Math.abs(s.z - p.z) < r + s.r) circles.push(s);
      for (const s of c.solidRects) if (rectOverlapsCircle(s, { ...p, r: r + 0.5 })) rects.push(s);
    }
    for (const s of landmarkCircles) if (dist(s, p) < r + s.r) circles.push(s);
    for (const w of wonders(p.x, p.z, r))
      for (const s of w.solids) if (dist(s, p) < r + s.r) circles.push(s);
    for (const s of landmarkRects) if (rectOverlapsCircle(s, { ...p, r })) rects.push(s);
    return { circles, rects };
  };

  const mineAt = (p: Vec2): MineSite | null => {
    for (const m of mines) {
      const r = mineRect(m);
      if (p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ) return m;
    }
    return null;
  };

  const buildingAt = (p: Vec2): Building | null => {
    for (const c of chunksNear(p, 1)) {
      for (const b of c.buildings) {
        const { rect } = b;
        if (p.x > rect.minX && p.x < rect.maxX && p.z > rect.minZ && p.z < rect.maxZ) return b;
      }
    }
    return null;
  };

  // The farm is always a green meadow, whatever the land around it.
  const farmLawn = grownPlot(landmarks.farm, FARM_GROW_MAX).rect;
  const onFarm = (x: number, z: number) =>
    x > farmLawn.minX - 6 &&
    x < farmLawn.maxX + 6 &&
    z > farmLawn.minZ - 6 &&
    z < farmLawn.maxZ + 6;

  let bridges: Bridge[] | null = null;

  return {
    seed,
    landmarks,
    height,
    biome: (x, z, h) => (onFarm(x, z) ? 'meadow' : noise.biome(x, z, h ?? height(x, z))),
    biomeMix: (x, z, h) =>
      onFarm(x, z)
        ? { biome: 'meadow', other: 'meadow', t: 0 }
        : noise.biomeMix(x, z, h ?? height(x, z)),
    chunk,
    chunksNear,
    chunkMade,
    solidsNear,
    buildingAt,
    labs: () => labSites(seed, noise, landmarks, clear),
    mysteries: () => mysterySites(seed, noise, landmarks, clear),
    portals,
    digSpots: () =>
      digSpotsOf(
        seed,
        noise,
        landmarks,
        clear,
        mysterySites(seed, noise, landmarks, clear),
        labSites(seed, noise, landmarks, clear),
      ),
    mines,
    mineAt,
    bridges: () => (bridges ??= findBridges(noise, landmarks)),
    volcanoes: noise.volcanoes,
    wonders,
    roadDistance,
    camp,
  };
}

export { CHUNK_SIZE };
