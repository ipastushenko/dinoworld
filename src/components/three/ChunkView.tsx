import { memo, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Color, MeshStandardMaterial, type Group } from 'three';

import { NO_PAGES } from '@/game/diary';
import type { ChunkData } from '@/game/world3d/chunk';
import type { Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { BuildingView, DebrisView, FlaskView } from './Buildings';
import { terrainGeometry } from './chunkGeometry';
import { CrateView } from './Crates';
import { ChunkDecor } from './DecorView';
import { useDrawLevel } from './drawLevel';
import { bushChoice, rockChoice, treeChoice, type Choice } from './flora/breeds';
import { floraShape } from './flora/catalog';
import { floraRockMaterial, floraTreeMaterial } from './flora/materials';
import { Instances } from './Instances';
import { groundLightPatch } from './landLight';
import { MysteryView } from './MysteryView';
import { FoodView, PageView } from './Pickups';
import { placement, type Placement } from './placement';
import { useShadersFirst } from './shadersFirst';
import {
  bushMaterial,
  CACTUS,
  crownMaterial,
  DEAD_BRANCHES,
  FLOWER,
  flowerMaterial,
  PALM_CROWN,
  PALM_TRUNK,
  TRUNK,
  trunkMaterial,
} from './shapes';
import { TrailView } from './TrailView';
import { hash } from './util';

const terrainMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
terrainMaterial.onBeforeCompile = groundLightPatch;

const TRUNK_COLORS = ['#6b4a2b', '#5c3f26', '#7a5534'].map((c) => new Color(c));
const FLOWERS = ['#ff6b8a', '#ffd23a', '#ffffff', '#b48cff', '#ff8c3a'].map((c) => new Color(c));
const pick = (list: Color[], v: number) =>
  list[Math.floor(v * list.length) % list.length] ?? list[0] ?? new Color();

interface StaticProps {
  world: World;
  chunk: ChunkData;
}

/** The ground of one chunk (also for the showcase pages). */
export const ChunkGround = memo(function ChunkGround({ world, chunk }: StaticProps) {
  const geometry = useMemo(() => terrainGeometry(world, chunk), [world, chunk]);
  return (
    <mesh geometry={geometry} material={terrainMaterial} receiveShadow matrixAutoUpdate={false} />
  );
});

const PALM = ['#4fae3a', '#5fbe44', '#3f9a33'].map((c) => new Color(c));
const CACTI = ['#5f9a4a', '#4f8a42', '#6fa858'].map((c) => new Color(c));
const DEAD = ['#6b5a4a', '#5a4c40', '#7a6a58'].map((c) => new Color(c));
const ROCK_TINT: Partial<Record<Biome, Color>> = {
  desert: new Color('#d8a868'),
  volcano: new Color('#3a3330'),
  snow: new Color('#e8eef2'),
  swamp: new Color('#7a8068'),
};

/** A copy's own shade: a little lighter or darker, a little warmer or cooler. */
function tint(v: number, w: number): Color {
  const k = 0.86 + v * 0.26;
  return new Color(k * (0.97 + w * 0.06), k, k * (1.03 - w * 0.06));
}

interface FloraGroup {
  family: string;
  variant: number;
  cls: 'tree' | 'rock' | 'bush';
  items: Placement[];
}

const FLORA_MATERIAL = {
  tree: floraTreeMaterial,
  rock: floraRockMaterial,
  bush: bushMaterial,
};

const ChunkPlants = memo(function ChunkPlants({ world, chunk, lod }: StaticProps & { lod: 0 | 1 }) {
  const plants = useMemo(() => {
    const palmTrunks: Placement[] = [];
    const trunks: Placement[] = [];
    const palms: Placement[] = [];
    const cacti: Placement[] = [];
    const dead: Placement[] = [];
    const flora = new Map<string, FloraGroup>();
    const add = (cls: FloraGroup['cls'], c: Choice, p: Placement) => {
      const key = `${cls}:${c.family}/${c.variant}`;
      let g = flora.get(key);
      if (!g) {
        g = { family: c.family, variant: c.variant, cls, items: [] };
        flora.set(key, g);
      }
      g.items.push(p);
    };
    chunk.trees.forEach((t, i) => {
      const s = t.scale;
      const rot = hash(t.x, t.z) * 6.3;
      const tone = hash(i, t.tone);
      const at = (list: Placement[], colors: Color[], sy = s) =>
        list.push(placement(t.x, t.y - 0.1, t.z, s, rot, pick(colors, tone), sy));
      const trunkColor = pick(TRUNK_COLORS, t.tone);
      switch (t.kind) {
        case 'cactus':
          at(cacti, CACTI, s * (0.8 + t.tone * 0.5));
          return;
        case 'palm':
          palmTrunks.push(placement(t.x, t.y - 0.1, t.z, s, rot, trunkColor, s));
          at(palms, PALM);
          return;
        case 'dead':
          trunks.push(placement(t.x, t.y - 0.1, t.z, s, rot, pick(DEAD, t.tone), s * 1.1));
          at(dead, DEAD);
          return;
        default: {
          // Leafy trees and pines: an ancient family of the place (see breeds.ts).
          const choice = treeChoice(t.kind, t.biome, t.x, t.z, hash(t.x * 1.3, t.z * 0.7));
          if (!choice) return;
          add(
            'tree',
            choice,
            placement(t.x, t.y - 0.1, t.z, s, rot, tint(tone, t.tone), s * (0.9 + t.tone * 0.3)),
          );
        }
      }
    });
    chunk.rocks.forEach((r) => {
      const g = 0.62 + r.tone * 0.26;
      const t = ROCK_TINT[r.biome];
      const color = t ? t.clone().multiplyScalar(0.95 + r.tone * 0.35) : new Color(g, g, g * 1.04);
      add('rock', rockChoice(r.biome, r.x, r.z, hash(r.x * 0.7, r.z * 1.9)), {
        ...placement(
          r.x,
          r.y + 0.05 * r.scale,
          r.z,
          r.scale,
          r.tone * 6,
          color,
          r.scale * (0.7 + r.tone * 0.4),
        ),
        sz: r.scale * (0.8 + hash(r.x) * 0.4),
      });
    });
    if (lod === 0)
      chunk.bushes.forEach((b, i) => {
        const y = world.height(b.x, b.z);
        add(
          'bush',
          bushChoice(world.biome(b.x, b.z, y), b.x, b.z, hash(b.z * 1.7, b.x)),
          placement(
            b.x,
            y - 0.05,
            b.z,
            0.9 + hash(i, b.x) * 0.35,
            hash(b.z) * 6,
            tint(hash(i, 13), hash(b.x, 3)),
          ),
        );
      });
    return { trunks, palmTrunks, palms, cacti, dead, flora: [...flora.values()] };
  }, [world, chunk, lod]);
  const far = lod === 1;
  // Shadows of low bushes and rocks are hardly seen: only "Beautiful" draws them.
  const smallShadows = useDrawLevel() === 'ultra';
  return (
    <>
      <Instances items={plants.trunks} geometry={TRUNK} material={trunkMaterial} />
      <Instances items={plants.palmTrunks} geometry={PALM_TRUNK} material={trunkMaterial} />
      <Instances items={plants.palms} geometry={PALM_CROWN} material={crownMaterial} />
      <Instances items={plants.cacti} geometry={CACTUS} material={crownMaterial} />
      <Instances items={plants.dead} geometry={DEAD_BRANCHES} material={trunkMaterial} />
      {plants.flora.map((g) => (
        <Instances
          key={`${g.cls}:${g.family}/${g.variant}`}
          items={g.items}
          geometry={floraShape(g.family, g.variant, far && g.cls !== 'bush' ? 1 : 0)}
          material={FLORA_MATERIAL[g.cls]}
          castShadow={g.cls === 'tree' || smallShadows}
        />
      ))}
    </>
  );
});

/** Flowers: only for chunks near the hero. */
const ChunkFlowers = memo(function ChunkFlowers({ world, chunk }: StaticProps) {
  const flowers = useMemo(
    () =>
      chunk.flowers.map((f) =>
        placement(f.x, world.height(f.x, f.z), f.z, 1, 0, pick(FLOWERS, f.tone)),
      ),
    [world, chunk],
  );
  return (
    <Instances items={flowers} geometry={FLOWER} material={flowerMaterial} castShadow={false} />
  );
});

export interface ChunkDynamic {
  /** Ids of boxes, debris piles and food that are gone right now. */
  empty: ReadonlySet<string>;
}

interface ChunkViewProps {
  world: World;
  cx: number;
  cz: number;
  lod: 0 | 1;
  /** A hidden chunk is built ahead (or kept) out of sight. */
  shown: boolean;
  /** Near enough for the tiniest things (footprint trails, food). */
  close: boolean;
  empty: ReadonlySet<string>;
}

function NearThings({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  useShadersFirst(ref);
  return (
    <group ref={ref} name="gfx-near">
      {children}
    </group>
  );
}

export function ChunkView({ world, cx, cz, lod, shown, close, empty }: ChunkViewProps) {
  const chunk = useMemo(() => world.chunk(cx, cz), [world, cx, cz]);
  const ref = useRef<Group>(null);
  const ground = useRef<Group>(null);
  const trees = useRef<Group>(null);
  useShadersFirst(ref);
  // The ground and the plants never move: their places are worked out once after each change
  // (here, after the children's own effects), and three skips them every frame.
  useLayoutEffect(() => {
    ground.current?.updateMatrixWorld(true);
    trees.current?.updateMatrixWorld(true);
  });
  return (
    // The outer group shows or hides the chunk; the inner one waits for its shaders. A hidden
    // chunk (built ahead or kept) is not looked at by three at all, not even its places.
    <group visible={shown} matrixWorldAutoUpdate={shown}>
      <group ref={ref}>
        <group ref={ground} name="gfx-ground" matrixWorldAutoUpdate={false}>
          <ChunkGround world={world} chunk={chunk} />
        </group>
        <group ref={trees} name="gfx-trees" matrixWorldAutoUpdate={false}>
          <ChunkPlants world={world} chunk={chunk} lod={lod} />
        </group>
        <group name="gfx-buildings">
          {chunk.buildings.map((b) => (
            <BuildingView key={b.id} b={b} close={close} />
          ))}
        </group>
        {lod === 0 && (
          <NearThings>
            {/* Farther off the flowers have shrunk to nothing (see uFadeSmall). */}
            {close && <ChunkFlowers world={world} chunk={chunk} />}
            <ChunkDecor world={world} chunk={chunk} />
            {(chunk.buildings.length > 0 || chunk.decor.length > 0) &&
              chunk.boxes.map((box) => {
                const home = chunk.buildings.find((b) => box.id.startsWith(`${b.id}/`));
                return (
                  <CrateView
                    key={box.id}
                    spot={box}
                    ground={home?.floor ?? world.height(box.x, box.z)}
                    place={!home ? 'wild' : home.kind === 'house' ? 'ruin' : 'expedition'}
                    full={!empty.has(box.id)}
                  />
                );
              })}
            {chunk.debris.map((d) =>
              empty.has(d.id) ? null : (
                <DebrisView
                  key={d.id}
                  spot={d}
                  ground={
                    chunk.buildings.find((b) => d.id.startsWith(`${b.id}/`))?.floor ??
                    world.height(d.x, d.z)
                  }
                />
              ),
            )}
            {chunk.flasks.map((f) => (
              <FlaskView
                key={f.id}
                spot={f}
                ground={
                  chunk.buildings.find((b) => f.id.startsWith(`${b.id}/`))?.floor ??
                  world.height(f.x, f.z)
                }
                opened={empty.has(f.id)}
              />
            ))}
            {close &&
              chunk.food.map((f) =>
                empty.has(f.id) ? null : <FoodView key={f.id} world={world} food={f} />,
              )}
            {chunk.mystery.map((m) => (
              <MysteryView key={m.id} world={world} site={m} />
            ))}
            {close && chunk.trails.map((t) => <TrailView key={t.id} world={world} trail={t} />)}
            {chunk.pages.map((p) =>
              empty.has(p.id) || empty.has(NO_PAGES) ? null : (
                <PageView
                  key={p.id}
                  spot={p}
                  ground={
                    chunk.buildings.find((b) => p.id.startsWith(`${b.id}/`))?.floor ??
                    world.height(p.x, p.z)
                  }
                />
              ),
            )}
          </NearThings>
        )}
      </group>
    </group>
  );
}
