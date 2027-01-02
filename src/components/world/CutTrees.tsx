import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, type RefObject } from 'react';
import { DynamicDrawUsage, Group, InstancedMesh, Object3D, Vector3 } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { townMaterial } from '@/components/towns/townMaterial';
import { block } from '@/components/worldLook/build';
import { chunkKey, type Tree } from '@/game/world3d/chunk';
import { TREE_REGROW, type SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { cutTrees, FALL, LIE, spotKey, STUMP_SHARE, SWING } from './cutRecord';

/**
 * What is left where a tree was cut: its stump (bark round, pale rings on top) until the sapling
 * is well grown, and for a while after the fall a little stack of fresh planks beside it. It also
 * keeps cutTrees (the plant stream's list) in step with the game's record of cut trees.
 */

const MAX = 96;
/** The planks lie by the stump this long after the fall. */
const PLANKS_FOR = 25;

const BARK: RGB = [0.36, 0.25, 0.16];
const RING: RGB = [0.86, 0.72, 0.5];
const PLANK: RGB = [0.78, 0.6, 0.38];

function stumpGeometry() {
  const b = new Builder();
  b.tube(
    [new Vector3(0, -0.15, 0), new Vector3(0, 0.25, 0), new Vector3(0, 0.42, 0)],
    0.62,
    0.48,
    10,
    BARK,
    0.8,
  );
  // Roots spreading at its foot.
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    b.tube(
      [
        new Vector3(Math.cos(a) * 0.4, 0.15, Math.sin(a) * 0.4),
        new Vector3(Math.cos(a) * 0.85, -0.05, Math.sin(a) * 0.85),
      ],
      0.16,
      0.05,
      5,
      BARK,
      0.75,
    );
  }
  // The cut face: pale wood with a darker ring.
  b.tube([new Vector3(0, 0.42, 0), new Vector3(0, 0.44, 0)], 0.47, 0.47, 10, RING, 1.1);
  b.tube([new Vector3(0, 0.44, 0), new Vector3(0, 0.445, 0)], 0.22, 0.22, 10, [0.7, 0.55, 0.35], 1);
  return b.geometry(false);
}

function planksGeometry() {
  const b = new Builder();
  for (let k = 0; k < 3; k++) {
    const y = 0.06 + k * 0.1;
    block(b, 0, y, (k - 1) * 0.02, 1.5, 0.08, 0.28, PLANK, 0);
    block(b, 0.03, y, 0.32 + (k - 1) * 0.02, 1.5, 0.08, 0.28, k % 2 ? PLANK : RING, 0);
  }
  return b.geometry(false);
}

const dummy = new Object3D();

/** The tree an id names (`cx,cz/t7`), found again in its chunk. */
function treeOf(world: World, id: string): Tree | null {
  const slash = id.indexOf('/');
  const [cx, cz] = id.slice(0, slash).split(',').map(Number);
  if (cx === undefined || cz === undefined) return null;
  const c = world.chunk(cx, cz);
  if (chunkKey(c.cx, c.cz) !== id.slice(0, slash)) return null;
  return c.trees.find((t) => t.id === id) ?? null;
}

interface Live {
  record: Readonly<Record<string, number>> | null;
  trees: { tree: Tree; at: number; dir: number }[];
  dirs: Map<string, number>;
  /** Frames drawn: the first ones draw even with nothing cut, so the shader is made early. */
  frames: number;
}

function sync(world: World, sim: SimState, live: Live): void {
  const record = sim.cut ?? {};
  cutTrees.now = sim.time;
  cutTrees.regrow = TREE_REGROW;
  if (record !== live.record) {
    live.record = record;
    live.trees = [];
    cutTrees.byKey.clear();
    for (const [id, at] of Object.entries(record)) {
      if (sim.time - at >= TREE_REGROW) continue;
      const tree = treeOf(world, id);
      if (!tree) continue;
      // It falls away from the explorer who cut it (or any way, for an old one).
      let dir = live.dirs.get(id);
      if (dir === undefined) {
        dir = sim.time - at < 1 ? sim.hero.angle : hash2(tree.x, tree.z, 9) * Math.PI * 2;
        live.dirs.set(id, dir);
      }
      live.trees.push({ tree, at, dir });
      cutTrees.byKey.set(spotKey(tree.x, tree.z), { at, dir });
    }
  }
  cutTrees.falling = live.trees.some((t) => {
    const age = sim.time - t.at;
    return age > SWING - 0.1 && age < SWING + FALL + LIE + 0.2;
  });
}

function place(stumps: InstancedMesh, planks: InstancedMesh, live: Live, now: number): void {
  let ns = 0;
  let np = 0;
  for (const { tree, at, dir } of live.trees) {
    const age = now - at;
    const grown = age / TREE_REGROW;
    const s = Math.min(2, tree.r / 0.45);
    if (age > SWING + FALL * 0.4 && grown < STUMP_SHARE + 0.25 && ns < MAX) {
      dummy.position.set(tree.x, tree.y, tree.z);
      dummy.rotation.set(0, hash2(tree.x, tree.z, 4) * 6.28, 0);
      dummy.scale.setScalar(s * 0.8);
      dummy.updateMatrix();
      stumps.setMatrixAt(ns++, dummy.matrix);
    }
    const lying = age - SWING - FALL - LIE;
    if (lying > 0 && lying < PLANKS_FOR && np < MAX) {
      dummy.position.set(
        tree.x + Math.sin(dir + 0.5) * (tree.r + 1.2),
        tree.y,
        tree.z + Math.cos(dir + 0.5) * (tree.r + 1.2),
      );
      dummy.rotation.set(0, dir, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      planks.setMatrixAt(np++, dummy.matrix);
    }
  }
  stumps.count = ns;
  planks.count = np;
  // Nothing cut: no draw at all (after the first frames, which make the shader).
  live.frames++;
  stumps.visible = ns > 0 || live.frames < 60;
  planks.visible = np > 0 || live.frames < 60;
  stumps.instanceMatrix.needsUpdate = true;
  planks.instanceMatrix.needsUpdate = true;
}

export function CutTrees({ world, simRef }: { world: World; simRef: RefObject<SimState | null> }) {
  const made = useMemo(() => {
    const mat = townMaterial('stumps');
    const stumps = new InstancedMesh(stumpGeometry(), mat, MAX);
    const planks = new InstancedMesh(planksGeometry(), mat, MAX);
    for (const m of [stumps, planks]) {
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = true;
    }
    const group = new Group();
    group.name = 'gfx-stumps';
    group.add(stumps, planks);
    const live: Live = { record: null, trees: [], dirs: new Map(), frames: 0 };
    return { group, stumps, planks, live };
  }, []);
  useEffect(
    () => () => {
      made.stumps.geometry.dispose();
      made.planks.geometry.dispose();
      cutTrees.byKey.clear();
      cutTrees.falling = false;
      made.live.record = null;
    },
    [made],
  );
  useFrame(() => {
    const sim = simRef.current;
    if (!sim) return;
    sync(world, sim, made.live);
    place(made.stumps, made.planks, made.live, sim.time);
  });
  return <primitive object={made.group} />;
}
