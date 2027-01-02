import { memo, useMemo, useRef, type ReactNode } from 'react';
import { MeshStandardMaterial, type Group } from 'three';

import { GameMystery } from '@/components/worldLook/places';
import { NO_PAGES } from '@/game/diary';
import type { ChunkData } from '@/game/world3d/chunk';
import type { World } from '@/game/world3d/world';

import { BuildingView, DebrisView, FlaskView } from './Buildings';
import { terrainGeometry } from './chunkGeometry';
import { CrateView } from './Crates';
import { ChunkDecor } from './DecorView';
import { groundLightPatch } from './landLight';
import { FoodView, PageView } from './Pickups';
import { useShadersFirst } from './shadersFirst';
import { TrailView } from './TrailView';

const terrainMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
terrainMaterial.onBeforeCompile = groundLightPatch;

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
  useShadersFirst(ref);
  return (
    // The outer group shows or hides the chunk; the inner one waits for its shaders. A hidden
    // chunk (built ahead or kept) is not looked at by three at all, not even its places.
    <group visible={shown} matrixWorldAutoUpdate={shown}>
      <group ref={ref}>
        <group name="gfx-buildings">
          {chunk.buildings.map((b) => (
            <BuildingView key={b.id} b={b} close={close} />
          ))}
        </group>
        {lod === 0 && (
          <NearThings>
            {/* Farther off the flowers have shrunk to nothing (see uFadeSmall). */}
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
              <GameMystery key={m.id} site={m} ground={world.height(m.x, m.z)} />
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
