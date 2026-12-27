import { memo, useMemo, useRef, type ReactNode } from 'react';
import { Color, MeshStandardMaterial, type Group } from 'three';

import { NO_PAGES } from '@/game/diary';
import type { ChunkData } from '@/game/world3d/chunk';
import type { Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { BuildingView, BoxView, DebrisView, FlaskView } from './Buildings';
import { terrainGeometry } from './chunkGeometry';
import { ChunkDecor } from './DecorView';
import { Instances } from './Instances';
import { MysteryView } from './MysteryView';
import { FoodView, PageView } from './Pickups';
import { placement, type Placement } from './placement';
import { useShadersFirst } from './shadersFirst';
import {
  BUSH,
  bushMaterial,
  CACTUS,
  DEAD_BRANCHES,
  crownMaterial,
  FLOWER,
  flowerMaterial,
  LEAFY_CROWN,
  LEAFY_CROWN_FAR,
  PALM_CROWN,
  PALM_TRUNK,
  PINE_CROWN,
  PINE_CROWN_FAR,
  ROCK,
  ROCK_FAR,
  rockMaterial,
  TRUNK,
  trunkMaterial,
} from './shapes';
import { TrailView } from './TrailView';
import { hash } from './util';

const terrainMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });

const PINE = ['#2f7a3b', '#25663a', '#3b8a45', '#2d6e47'].map((c) => new Color(c));
const LEAFY = ['#5aa83c', '#6fb83f', '#8cc24a', '#4f9a3a', '#d99a3a'].map((c) => new Color(c));
const TRUNK_COLORS = ['#6b4a2b', '#5c3f26', '#7a5534'].map((c) => new Color(c));
const FLOWERS = ['#ff6b8a', '#ffd23a', '#ffffff', '#b48cff', '#ff8c3a'].map((c) => new Color(c));
const pick = (list: Color[], v: number) =>
  list[Math.floor(v * list.length) % list.length] ?? list[0] ?? new Color();

interface StaticProps {
  world: World;
  chunk: ChunkData;
}

const ChunkGround = memo(function ChunkGround({ world, chunk }: StaticProps) {
  const geometry = useMemo(() => terrainGeometry(world, chunk), [world, chunk]);
  return (
    <mesh geometry={geometry} material={terrainMaterial} receiveShadow matrixAutoUpdate={false} />
  );
});

/** Crown colours of each biome (pines and leafy trees). */
const PINE_BY_BIOME: Partial<Record<Biome, Color[]>> = {
  snow: ['#dfe9ef', '#c9dbe3', '#eef4f7', '#b9d0d6'].map((c) => new Color(c)),
};
const LEAFY_BY_BIOME: Partial<Record<Biome, Color[]>> = {
  swamp: ['#5f7a35', '#4d6a2e', '#6d7f3a', '#56702f'].map((c) => new Color(c)),
  jungle: ['#2f9a3a', '#21883a', '#3fae3f', '#1f7a32'].map((c) => new Color(c)),
};
const PALM = ['#4fae3a', '#5fbe44', '#3f9a33'].map((c) => new Color(c));
const CACTI = ['#5f9a4a', '#4f8a42', '#6fa858'].map((c) => new Color(c));
const DEAD = ['#6b5a4a', '#5a4c40', '#7a6a58'].map((c) => new Color(c));
const ROCK_TINT: Partial<Record<Biome, Color>> = {
  desert: new Color('#d8a868'),
  volcano: new Color('#3a3330'),
  snow: new Color('#e8eef2'),
  swamp: new Color('#7a8068'),
};

const ChunkPlants = memo(function ChunkPlants({ world, chunk, lod }: StaticProps & { lod: 0 | 1 }) {
  const plants = useMemo(() => {
    const trunks: Placement[] = [];
    const palmTrunks: Placement[] = [];
    const pines: Placement[] = [];
    const leafy: Placement[] = [];
    const palms: Placement[] = [];
    const cacti: Placement[] = [];
    const dead: Placement[] = [];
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
          const pine = t.kind === 'pine';
          trunks.push(placement(t.x, t.y - 0.1, t.z, s, rot, trunkColor, s * (pine ? 1 : 1.05)));
          const colors = pine
            ? (PINE_BY_BIOME[t.biome] ?? PINE)
            : (LEAFY_BY_BIOME[t.biome] ?? LEAFY);
          at(pine ? pines : leafy, colors, s * (0.9 + t.tone * 0.35));
        }
      }
    });
    const rocks = chunk.rocks.map((r) => {
      const g = 0.5 + r.tone * 0.22;
      const tint = ROCK_TINT[r.biome];
      const color = tint
        ? tint.clone().multiplyScalar(0.8 + r.tone * 0.3)
        : new Color(g, g, g * 1.04);
      return {
        ...placement(
          r.x,
          r.y + 0.1 * r.scale,
          r.z,
          r.scale,
          r.tone * 6,
          color,
          r.scale * (0.55 + r.tone * 0.4),
        ),
        sz: r.scale * (0.8 + hash(r.x) * 0.4),
      };
    });
    const bushes = chunk.bushes.map((b, i) =>
      placement(
        b.x,
        world.height(b.x, b.z) - 0.05,
        b.z,
        0.9 + hash(i, b.x) * 0.35,
        hash(b.z) * 6,
        new Color('#4a9a34').lerp(new Color('#2f7228'), hash(i, 13)),
      ),
    );
    return {
      trunks,
      palmTrunks,
      pines,
      leafy,
      palms,
      cacti,
      dead,
      rocks,
      bushes: lod === 0 ? bushes : [],
    };
  }, [world, chunk, lod]);
  const far = lod === 1;
  return (
    <>
      <Instances items={plants.trunks} geometry={TRUNK} material={trunkMaterial} />
      <Instances items={plants.palmTrunks} geometry={PALM_TRUNK} material={trunkMaterial} />
      <Instances
        items={plants.pines}
        geometry={far ? PINE_CROWN_FAR : PINE_CROWN}
        material={crownMaterial}
      />
      <Instances
        items={plants.leafy}
        geometry={far ? LEAFY_CROWN_FAR : LEAFY_CROWN}
        material={crownMaterial}
      />
      <Instances items={plants.palms} geometry={PALM_CROWN} material={crownMaterial} />
      <Instances items={plants.cacti} geometry={CACTUS} material={crownMaterial} />
      <Instances items={plants.dead} geometry={DEAD_BRANCHES} material={trunkMaterial} />
      <Instances items={plants.rocks} geometry={far ? ROCK_FAR : ROCK} material={rockMaterial} />
      <Instances items={plants.bushes} geometry={BUSH} material={bushMaterial} />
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

export function ChunkView({ world, cx, cz, lod, empty }: ChunkViewProps) {
  const chunk = useMemo(() => world.chunk(cx, cz), [world, cx, cz]);
  const ref = useRef<Group>(null);
  useShadersFirst(ref);
  return (
    <group ref={ref}>
      <group name="gfx-ground">
        <ChunkGround world={world} chunk={chunk} />
      </group>
      <group name="gfx-trees">
        <ChunkPlants world={world} chunk={chunk} lod={lod} />
      </group>
      <group name="gfx-buildings">
        {chunk.buildings.map((b) => (
          <BuildingView key={b.id} b={b} />
        ))}
      </group>
      {lod === 0 && (
        <NearThings>
          <ChunkFlowers world={world} chunk={chunk} />
          <ChunkDecor world={world} chunk={chunk} />
          {(chunk.buildings.length > 0 || chunk.decor.length > 0) &&
            chunk.boxes.map((box) => (
              <BoxView
                key={box.id}
                spot={box}
                ground={
                  chunk.buildings.find((b) => box.id.startsWith(`${b.id}/`))?.floor ??
                  world.height(box.x, box.z)
                }
                full={!empty.has(box.id)}
              />
            ))}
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
          {chunk.food.map((f) =>
            empty.has(f.id) ? null : <FoodView key={f.id} world={world} food={f} />,
          )}
          {chunk.mystery.map((m) => (
            <MysteryView key={m.id} world={world} site={m} />
          ))}
          {chunk.trails.map((t) => (
            <TrailView key={t.id} world={world} trail={t} />
          ))}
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
  );
}
