import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { type Mesh, Vector3 } from 'three';

import type { DinoColor, Species } from '@/game/types';

import { DETAIL_KEEP, DETAIL_NEAR, DETAIL_PREPARE, dinoDetail } from './dinoLod';
import { detailReady, dinoGeometry, dinoMaterial, prepareDetail } from './dinoShapes';

const at = new Vector3();

/**
 * A dinosaur's body, legs and wings (named `leg0`…, `wing-1`/`wing1` for the animations). Up
 * close the detailed model is shown, farther the simple one: the same meshes get the other
 * shapes, so there are no more draws. `detail` forces one of them (the zoo's pictures).
 */
export function DinoMeshes({
  species,
  color,
  parts,
  shadows = true,
  detail,
}: {
  species: Species;
  color: DinoColor;
  parts?: Species | undefined;
  shadows?: boolean;
  detail?: boolean;
}) {
  const simple = dinoGeometry(species, color, parts);
  const material = dinoMaterial(color);
  const body = useRef<Mesh>(null);
  const legs = useRef<(Mesh | null)[]>([]);
  const wings = useRef<(Mesh | null)[]>([]);
  const state = useRef({ fine: false, wait: 0 });

  useFrame(({ camera }, dt) => {
    const b = body.current;
    if (!b) return;
    const s = state.current;
    s.wait -= dt;
    if (s.wait > 0 && detail === undefined) return;
    s.wait = 0.25;
    let fine = detail ?? false;
    if (detail === undefined && dinoDetail.on) {
      b.getWorldPosition(at);
      const d = at.distanceTo(camera.position);
      // Built ahead while still far; shown only once ready.
      if (d < DETAIL_PREPARE) prepareDetail(species, color, parts);
      fine = d < (s.fine ? DETAIL_KEEP : DETAIL_NEAR) && detailReady(species, color, parts);
    }
    if (fine === s.fine) return;
    s.fine = fine;
    const g = fine ? dinoGeometry(species, color, parts, true) : simple;
    b.geometry = g.body;
    g.legs.forEach((l, i) => {
      const m = legs.current[i];
      if (m) m.geometry = l.geometry;
    });
    g.wings.forEach((w, i) => {
      const m = wings.current[i];
      if (m) m.geometry = w.geometry;
    });
  });

  return (
    <>
      <mesh ref={body} geometry={simple.body} material={material} castShadow={shadows} />
      {simple.legs.map((l, i) => (
        <mesh
          key={i}
          ref={(m) => {
            legs.current[i] = m;
          }}
          name={`leg${i}`}
          geometry={l.geometry}
          material={material}
          position={[l.x, l.y, l.z]}
          castShadow={shadows}
        />
      ))}
      {simple.wings.map((w, i) => (
        <mesh
          key={w.side}
          ref={(m) => {
            wings.current[i] = m;
          }}
          name={`wing${w.side}`}
          geometry={w.geometry}
          material={material}
          position={[w.x, w.y, w.z]}
          castShadow={shadows}
        />
      ))}
    </>
  );
}
