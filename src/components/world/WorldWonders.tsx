import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Group, Mesh, type BufferGeometry, type Material, type Object3D } from 'three';

import { frameQueue } from '@/components/jungle/frameQueue';
import type { World } from '@/game/world3d/world';

import { wonderModel } from './wonderModels';

/** Seen from this far (they are big; the haze takes them), built a little before. */
const NEAR = 900;
const FAR = 1150;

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

  useEffect(() => {
    const map = shown.current;
    return () => {
      for (const o of map.values()) if (o) dispose(o);
      map.clear();
      group.clear();
    };
  }, [group]);

  useFrame(({ camera }, dt) => {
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

  return <primitive object={group} />;
}
