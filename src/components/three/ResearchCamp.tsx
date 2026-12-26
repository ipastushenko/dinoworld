import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  Color,
  DoubleSide,
  MeshStandardMaterial,
  Object3D,
  type Group,
  type InstancedMesh,
  type Mesh,
  type Sprite,
} from 'three';

import type { CampLayout, Tent, TentTab } from '@/game/world3d/camp';
import type { Rect } from '@/game/world3d/geometry';
import type { City } from '@/game/world3d/landmarks';

import { FarmModel } from './FarmModels';
import { emojiTexture, fadeNear } from './sprites';

const std = (color: string, extra: Partial<MeshStandardMaterial> = {}) =>
  Object.assign(new MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 }), extra);

const M = {
  stake: std('#8a5a30'),
  rail: std('#a87a48'),
  dark: std('#3a2a1c'),
  stone: std('#8d8a82'),
  log: std('#6b4423'),
  flame: std('#ffb030', { emissive: new Color('#ff7a10'), emissiveIntensity: 2.2 }),
  pad: std('#55585e'),
  white: std('#f4f1e8'),
  heli: std('#2f8a5a'),
  heliDark: std('#1f3a2c'),
  glass: std('#bfe8ff', { roughness: 0.1, transparent: true, opacity: 0.6 }),
  flag: std('#2f9a5a', { side: DoubleSide }),
  pole: std('#d8d8d8', { metalness: 0.4 }),
};

/** Canvas colours of the tents, so the child can tell them apart from afar. */
const TENT_COLOR: Record<TentTab, MeshStandardMaterial> = {
  quests: std('#d9a441', { side: DoubleSide }),
  shop: std('#d65b4a', { side: DoubleSide }),
  nest: std('#7bb661', { side: DoubleSide }),
  work: std('#4f86c6', { side: DoubleSide }),
  pedia: std('#9b6bc4', { side: DoubleSide }),
};

const TENT_SIGN: Record<TentTab, string> = {
  quests: '📋',
  shop: '🏪',
  nest: '🪺',
  work: '🧩',
  pedia: '📖',
};

/** A flat emoji sign over a tent or the gate; it fades away when the camera comes close. */
function Sign({ text, y, scale = 1 }: { text: string; y: number; scale?: number }) {
  const ref = useRef<Sprite>(null);
  const map = emojiTexture(text);
  useFrame(({ camera }) => {
    const s = ref.current;
    if (s) fadeNear(s, camera.position);
  });
  if (!map) return null;
  return (
    <sprite ref={ref} position={[0, y, 0]} scale={[scale, scale, 1]}>
      <spriteMaterial map={map} transparent depthWrite={false} />
    </sprite>
  );
}

/** An A-frame tent: a canvas roof down to the ground, a dark door on the side to the middle. */
function TentModel({ tent, ground }: { tent: Tent; ground: number }) {
  // Built along z with the door at +z, then turned so the door looks where it should.
  const turn = Math.atan2(tent.door.x, tent.door.z);
  const length = tent.door.x !== 0 ? tent.w : tent.d;
  const width = tent.door.x !== 0 ? tent.d : tent.w;
  const height = 2.3;
  return (
    <group position={[tent.x, ground, tent.z]} rotation={[0, turn, 0]}>
      {/* A triangle prism: a three-sided cylinder lying along z, flat side down. */}
      <mesh
        position={[0, height / 3, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[width / 1.73, 1, height / 1.5]}
        material={TENT_COLOR[tent.tab]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[1, 1, length, 3, 1]} />
      </mesh>
      {/* The door: a dark triangle on the front. */}
      <mesh position={[0, 0.72, length / 2 + 0.02]} material={M.dark}>
        <circleGeometry args={[0.75, 3, Math.PI / 2]} />
      </mesh>
      {/* Ridge pole and pegs. */}
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.stake}>
        <cylinderGeometry args={[0.05, 0.05, length + 0.4, 6]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, height / 2, side * (length / 2 + 0.12)]} material={M.stake}>
          <cylinderGeometry args={[0.05, 0.05, height, 6]} />
        </mesh>
      ))}
      <group position={[0, 0, length / 2 + 0.3]}>
        <Sign text={TENT_SIGN[tent.tab]} y={height + 0.7} scale={0.7} />
      </group>
    </group>
  );
}

/** Every stake of the fence in one draw call, and two rails along each piece. */
function Fence({ pieces, ground }: { pieces: Rect[]; ground: number }) {
  const stakes = useMemo(() => {
    const out: { x: number; z: number }[] = [];
    for (const r of pieces) {
      const alongX = r.maxX - r.minX > r.maxZ - r.minZ;
      const length = alongX ? r.maxX - r.minX : r.maxZ - r.minZ;
      const n = Math.max(2, Math.round(length / 0.9));
      const cx = (r.minX + r.maxX) / 2;
      const cz = (r.minZ + r.maxZ) / 2;
      for (let k = 0; k <= n; k++) {
        const t = -length / 2 + (k * length) / n;
        out.push(alongX ? { x: cx + t, z: cz } : { x: cx, z: cz + t });
      }
    }
    return out;
  }, [pieces]);
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new Object3D();
    stakes.forEach((p, k) => {
      o.position.set(p.x, ground + 0.8, p.z);
      o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [stakes, ground]);
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, M.stake, stakes.length]}>
        <cylinderGeometry args={[0.09, 0.11, 1.6, 5]} />
      </instancedMesh>
      {pieces.flatMap((r) => {
        const alongX = r.maxX - r.minX > r.maxZ - r.minZ;
        const w = alongX ? r.maxX - r.minX : 0.08;
        const d = alongX ? 0.08 : r.maxZ - r.minZ;
        const cx = (r.minX + r.maxX) / 2;
        const cz = (r.minZ + r.maxZ) / 2;
        return [0.55, 1.15].map((y) => (
          <mesh key={`${cx}/${cz}/${y}`} position={[cx, ground + y, cz]} material={M.rail}>
            <boxGeometry args={[w, 0.1, d]} />
          </mesh>
        ));
      })}
    </group>
  );
}

/** Stones in a ring, crossed logs and a flickering flame. */
function Campfire({ x, z, ground }: { x: number; z: number; ground: number }) {
  const flame = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const f = flame.current;
    if (!f) return;
    const t = clock.elapsedTime;
    const s = 1 + Math.sin(t * 11) * 0.08 + Math.sin(t * 17) * 0.05;
    f.scale.set(s, 1 + Math.sin(t * 9) * 0.15, s);
  });
  return (
    <group position={[x, ground, z]}>
      <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.stone}>
        <torusGeometry args={[0.5, 0.14, 5, 9]} />
      </mesh>
      {[0, Math.PI / 2].map((a) => (
        <mesh key={a} position={[0, 0.15, 0]} rotation={[0, a, Math.PI / 2]} material={M.log}>
          <cylinderGeometry args={[0.07, 0.07, 0.8, 6]} />
        </mesh>
      ))}
      <mesh ref={flame} position={[0, 0.45, 0]} material={M.flame}>
        <coneGeometry args={[0.25, 0.7, 7]} />
      </mesh>
      {/* Logs to sit on. */}
      {[1, -1].map((side) => (
        <mesh
          key={side}
          position={[side * 1.3, 0.2, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={M.log}
        >
          <cylinderGeometry args={[0.2, 0.2, 1.2, 8]} />
        </mesh>
      ))}
    </group>
  );
}

/** The helipad with the camp's helicopter (its rotor turns slowly). */
function Helicopter({ x, z, ground }: { x: number; z: number; ground: number }) {
  const rotor = useRef<Group>(null);
  useFrame((_, dt) => {
    if (rotor.current) rotor.current.rotation.y += dt * 0.6;
  });
  return (
    <group position={[x, ground, z]}>
      <mesh position={[0, 0.04, 0]} material={M.pad} receiveShadow>
        <cylinderGeometry args={[1.9, 1.9, 0.08, 20]} />
      </mesh>
      {/* The H. */}
      <mesh position={[-0.45, 0.09, 0]} material={M.white}>
        <boxGeometry args={[0.18, 0.02, 1.2]} />
      </mesh>
      <mesh position={[0.45, 0.09, 0]} material={M.white}>
        <boxGeometry args={[0.18, 0.02, 1.2]} />
      </mesh>
      <mesh position={[0, 0.09, 0]} material={M.white}>
        <boxGeometry args={[0.9, 0.02, 0.18]} />
      </mesh>
      <group position={[0, 0, 0.2]}>
        {/* Skids. */}
        {[-0.5, 0.5].map((sx) => (
          <mesh
            key={sx}
            position={[sx, 0.18, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            material={M.heliDark}
          >
            <cylinderGeometry args={[0.04, 0.04, 2, 6]} />
          </mesh>
        ))}
        {/* Body, window, tail. */}
        <mesh position={[0, 0.95, 0.1]} scale={[0.75, 0.7, 1.2]} material={M.heli} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
        </mesh>
        <mesh position={[0, 1.05, 0.85]} scale={[0.55, 0.45, 0.5]} material={M.glass}>
          <sphereGeometry args={[1, 12, 8]} />
        </mesh>
        <mesh position={[0, 1.1, -1.6]} rotation={[Math.PI / 2, 0, 0]} material={M.heli}>
          <cylinderGeometry args={[0.1, 0.18, 2.2, 8]} />
        </mesh>
        <mesh position={[0.12, 1.35, -2.6]} material={M.heliDark}>
          <boxGeometry args={[0.04, 0.7, 0.12]} />
        </mesh>
        <mesh position={[0, 1.7, 0.1]} material={M.heliDark}>
          <cylinderGeometry args={[0.06, 0.06, 0.3, 6]} />
        </mesh>
        <group ref={rotor} position={[0, 1.88, 0.1]}>
          <mesh material={M.heliDark}>
            <boxGeometry args={[4.2, 0.04, 0.2]} />
          </mesh>
          <mesh material={M.heliDark}>
            <boxGeometry args={[0.2, 0.04, 4.2]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** A tall pole with the camp's green flag. */
function Flag({ x, z, ground }: { x: number; z: number; ground: number }) {
  const cloth = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (cloth.current) cloth.current.rotation.y = Math.sin(clock.elapsedTime * 1.7) * 0.25;
  });
  return (
    <group position={[x, ground, z]}>
      <mesh position={[0, 2.5, 0]} material={M.pole}>
        <cylinderGeometry args={[0.05, 0.06, 5, 8]} />
      </mesh>
      <group position={[0, 4.5, 0]}>
        <mesh ref={cloth} position={[0.6, 0, 0]} material={M.flag}>
          <planeGeometry args={[1.2, 0.75]} />
        </mesh>
      </group>
    </group>
  );
}

/** Two tall posts and a board over the opening in the fence. */
function Gate({ city, gateHalf, ground }: { city: City; gateHalf: number; ground: number }) {
  const x = city.x + city.half - 0.15;
  return (
    <group position={[x, ground, city.z]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 1.5, side * (gateHalf + 0.1)]} material={M.stake} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 3, 6]} />
        </mesh>
      ))}
      <mesh position={[0, 2.85, 0]} material={M.rail}>
        <boxGeometry args={[0.2, 0.5, gateHalf * 2 + 0.6]} />
      </mesh>
      <group position={[0.4, 0, 0]}>
        <Sign text="🏕️" y={3.7} scale={0.8} />
      </group>
    </group>
  );
}

/** The research camp where the old town stood: walk in, and E at a tent opens it. */
export function ResearchCamp({
  city,
  layout,
  heightAt,
}: {
  city: City;
  layout: CampLayout;
  heightAt: (x: number, z: number) => number;
}) {
  const ground = useMemo(() => heightAt(city.x, city.z), [heightAt, city]);
  return (
    <group>
      <Fence pieces={layout.fence} ground={ground} />
      <Gate city={city} gateHalf={layout.gateHalf} ground={ground} />
      {layout.tents.map((t) => (
        <TentModel key={t.tab} tent={t} ground={ground} />
      ))}
      <Campfire x={layout.fire.x} z={layout.fire.z} ground={ground} />
      <group position={[layout.tower.x, ground, layout.tower.z]}>
        <FarmModel kind="tower" />
      </group>
      <Helicopter x={layout.helipad.x} z={layout.helipad.z} ground={ground} />
      <Flag x={layout.flag.x} z={layout.flag.z} ground={ground} />
    </group>
  );
}
