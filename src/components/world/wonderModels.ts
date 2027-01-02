import { Mesh, Vector3, type Object3D } from 'three';

import { deadTrees } from '@/components/biomes/landmarks/deadTrees';
import { desertRocks } from '@/components/biomes/landmarks/desertRocks';
import { greatOak } from '@/components/biomes/landmarks/greatOak';
import { pillars } from '@/components/biomes/landmarks/pillars';
import { tallTrees } from '@/components/biomes/landmarks/tallTrees';
import { tinted } from '@/components/biomes/shapes/common';
import { lindenCrown, lindenTrunk } from '@/components/biomes/shapes/meadow';
import { snowyRock } from '@/components/biomes/shapes/snow';
import { oldPineTrunk } from '@/components/biomes/shapes/taiga';
import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, crownGeometry } from '@/components/jungle/plantShapes';
import type { Wonder } from '@/game/world3d/wonders';

/**
 * The model of one big form of a place (wonders.ts), built in place from the showcases' own
 * shapes: the forest's great oak, the meadow's linden, the rocks' pillars, the desert's arch and
 * buttes, snowy crags, the swamp's dead trees, the pine forest's old pines.
 */
export function wonderModel(w: Wonder, heightAt: (x: number, z: number) => number): Object3D {
  const at = w.parts.map((p) => ({ ...p, y: heightAt(p.x, p.z) }));
  switch (w.kind) {
    case 'greatOak': {
      const p = at[0] ?? { x: w.x, z: w.z, y: heightAt(w.x, w.z), h: 12 };
      return greatOak(p.x, p.y - 0.3, p.z, p.h, 26);
    }
    case 'linden':
      return tallTrees(
        'meadow-linden',
        at.map((p) => ({
          x: p.x,
          y: p.y - 0.3,
          z: p.z,
          height: p.h,
          thick: 3.2,
          crown: 34,
          depth: 20,
        })),
        lindenTrunk(),
        lindenCrown(),
        { crown: false, canopy: false, wind: 0.2, windHeight: 25, flutter: 0.04 },
      );
    case 'pillars':
      return pillars(
        at.map((p) => ({ x: p.x, y: p.y - 1, z: p.z, r: p.r, height: p.h, seed: p.seed })),
      );
    case 'arch':
      return desertRocks(
        at
          .filter((p) => p.span !== undefined)
          .map((p) => ({
            x: p.x,
            y: p.y - 1,
            z: p.z,
            span: p.span ?? 30,
            height: p.h,
            yaw: p.yaw ?? 0,
            seed: p.seed,
          })),
        at
          .filter((p) => p.span === undefined)
          .map((p) => ({ x: p.x, y: p.y - 1, z: p.z, r: p.r, height: p.h, seed: p.seed })),
      );
    case 'crags': {
      const b = new Builder();
      for (const c of at) snowyRock(b, new Vector3(c.x, c.y - 1, c.z), c.r, c.h, c.seed, 0.6);
      const m = plantMaterial({
        key: 'snow-rocks',
        wind: 0,
        windHeight: 1,
        canopy: false,
        doubleSide: true,
      });
      m.look.value.set(5000, 1, 0, 1);
      const mesh = new Mesh(b.geometry(true), m.material);
      mesh.frustumCulled = false;
      return mesh;
    }
    case 'deadTrees':
      return deadTrees(
        at.map((p) => ({ x: p.x, y: p.y - 0.3, z: p.z, height: p.h, seed: p.seed })),
      );
    case 'oldPines':
      return tallTrees(
        'taiga-old-pine',
        at.map((p) => ({
          x: p.x,
          y: p.y - 0.3,
          z: p.z,
          height: p.h,
          thick: 2.6,
          crown: 20,
          depth: 8,
        })),
        oldPineTrunk(),
        tinted(crownGeometry(6, 1, 1), [0.42, 0.6, 0.42]),
        { crown: false, canopy: false },
      );
  }
}
