import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Group, Mesh, type Object3D } from 'three';

import { frameQueue } from '@/components/jungle/frameQueue';
import type { WonderKind } from '@/game/world3d/wonders';
import type { World } from '@/game/world3d/world';

import { wonderModel } from './wonderModels';

/** Seen from this far (they are big; the haze takes them), built a little before. */
const NEAR = 900;
const FAR = 1150;
const WONDER_KINDS: readonly WonderKind[] = [
  'greatOak',
  'linden',
  'pillars',
  'arch',
  'crags',
  'deadTrees',
  'oldPines',
];

function dispose(o: Object3D): void {
  o.traverse((c) => {
    if (!(c instanceof Mesh)) return;
    const mesh = c as Mesh;
    mesh.geometry.dispose();
    const m = mesh.material;
    if (Array.isArray(m)) for (const x of m) x.dispose();
    else m.dispose();
  });
}

/**
 * The big forms of the places around the camera (wonders.ts): each built once it comes within
 * sight (one task of the frame's queue), thrown away when far behind.
 */
export function WorldWonders({ world }: { world: World }) {
  const group = useMemo(() => {
    const g = new Group();
    g.name = 'gfx-places';
    return g;
  }, []);
  const shown = useRef(new Map<string, Object3D | null>());
  const since = useRef(1);
  // One small model of every kind, drawn far under the ground for the first frames and then
  // kept hidden: their shaders are built at the start and stay built (a real one, thrown away
  // behind, would take its shaders with it).
  const warm = useMemo(() => {
    const g = new Group();
    g.name = 'gfx-places-warm';
    for (const kind of WONDER_KINDS) {
      const part = { x: 0, z: 0, r: 1, h: 3, seed: 1, ...(kind === 'arch' ? { span: 4 } : {}) };
      const o = wonderModel(
        { id: `warm-${kind}`, kind, x: 0, z: 0, parts: [part], solids: [], reach: 1 },
        () => -2000,
      );
      o.traverse((c) => {
        c.frustumCulled = false;
      });
      g.add(o);
    }
    return g;
  }, []);
  const warming = useRef(4);
  const warmRef = useRef<Group>(null);

  useEffect(() => {
    const map = shown.current;
    return () => {
      for (const o of map.values()) if (o) dispose(o);
      map.clear();
      group.clear();
    };
  }, [group]);
  useEffect(
    () => () => {
      dispose(warm);
    },
    [warm],
  );

  useFrame(({ camera }, dt) => {
    if (warming.current > 0 && --warming.current === 0 && warmRef.current)
      warmRef.current.visible = false;
    since.current += dt;
    if (since.current < 1) return;
    since.current = 0;
    const p = camera.position;
    const map = shown.current;
    for (const w of world.wonders(p.x, p.z, NEAR)) {
      if (map.has(w.id)) continue;
      map.set(w.id, null);
      frameQueue.push(() => {
        if (!map.has(w.id)) return;
        const o = wonderModel(w, world.height);
        o.name = w.id;
        map.set(w.id, o);
        group.add(o);
      });
    }
    const keep = new Set(world.wonders(p.x, p.z, FAR).map((w) => w.id));
    for (const [id, o] of map) {
      if (keep.has(id)) continue;
      if (o) {
        group.remove(o);
        dispose(o);
      }
      map.delete(id);
    }
  });

  return (
    <>
      <primitive object={group} />
      <primitive ref={warmRef} object={warm} />
    </>
  );
}
