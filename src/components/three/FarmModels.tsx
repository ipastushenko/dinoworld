import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { MeshStandardMaterial, type Group, type Material, type Mesh } from 'three';

import { ITEM, type FarmKind } from '@/game/farm/catalog';
import { GARDEN_MAX, GARDEN_SECONDS } from '@/game/farm/farm';
import { CELL, GATE_WIDTH } from '@/game/farm/layout';
import { useText } from '@/i18n/lang';

import { FM, PETALS, SHIRT_MATS } from './farmMaterials';
import { labelTexture } from './sprites';

type V3 = [number, number, number];

function Box({ p, s, m, r }: { p: V3; s: V3; m: Material; r?: V3 }) {
  return (
    <mesh position={p} rotation={r ?? [0, 0, 0]} material={m} castShadow receiveShadow>
      <boxGeometry args={s} />
    </mesh>
  );
}

function Label({ text, y, scale = 1 }: { text: string; y: number; scale?: number }) {
  const map = labelTexture(text);
  if (!map) return null;
  return (
    <sprite position={[0, y, 0]} scale={[2.6 * scale, 0.73 * scale, 1]}>
      <spriteMaterial map={map} transparent depthWrite={false} />
    </sprite>
  );
}

/** A pen: fence with a gate on the +z side, a feeder next to the gate, dirt inside. */
function Pen({
  w,
  d,
  meat,
  pool = false,
  stock,
  label,
  mat,
}: {
  w: number;
  d: number;
  meat: boolean;
  /** A pool for sea reptiles: water inside the fence. */
  pool?: boolean;
  stock: number;
  label: string;
  mat?: Material | undefined;
}) {
  const W = w * CELL;
  const D = d * CELL;
  const post = mat ?? (meat ? FM.darkWood : FM.wood);
  const rail = mat ?? (meat ? FM.metal : FM.wood);
  const height = meat ? 1.6 : 1.1;
  const gap = GATE_WIDTH / 2;
  const posts: [number, number][] = [];
  for (let x = -W / 2; x <= W / 2 + 0.01; x += CELL) {
    posts.push([x, -D / 2]);
    if (Math.abs(x) > gap) posts.push([x, D / 2]);
  }
  for (let z = -D / 2 + CELL; z < D / 2 - 0.01; z += CELL) posts.push([-W / 2, z], [W / 2, z]);
  // Rails: [centre x, centre z, length, along x?]
  const side = (W / 2 - gap) / 2 + gap;
  const rails: [number, number, number, boolean][] = [
    [0, -D / 2, W, true],
    [-side, D / 2, W / 2 - gap, true],
    [side, D / 2, W / 2 - gap, true],
    [-W / 2, 0, D, false],
    [W / 2, 0, D, false],
  ];
  const heights = meat ? [0.5, 1.0, 1.45] : [0.45, 0.85];
  const feeder: V3 = [-CELL, 0, D / 2 - CELL / 2];
  const food = Math.min(stock, 8);
  return (
    <group>
      <mesh
        position={[0, 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={mat ?? (pool ? FM.water : FM.dirt)}
        receiveShadow
      >
        <planeGeometry args={[W - 0.3, D - 0.3]} />
      </mesh>
      {posts.map(([x, z], i) => (
        <Box key={i} p={[x, height / 2, z]} s={[0.22, height, 0.22]} m={post} />
      ))}
      {rails.flatMap(([x, z, len, alongX], i) =>
        heights.map((y) => (
          <Box
            key={`${i}-${y}`}
            p={[x, y, z]}
            s={alongX ? [len, 0.12, 0.1] : [0.1, 0.12, len]}
            m={rail}
          />
        )),
      )}
      {/* Gate posts and a board with the sign */}
      {[-gap, gap].map((x) => (
        <Box key={x} p={[x, (height + 0.9) / 2, D / 2]} s={[0.3, height + 0.9, 0.3]} m={post} />
      ))}
      <Box p={[0, height + 0.8, D / 2]} s={[GATE_WIDTH + 0.4, 0.3, 0.2]} m={post} />
      {!mat && (
        <group position={[0, 0, D / 2]}>
          <Label text={label} y={height + 1.55} />
        </group>
      )}
      {/* Feeder */}
      <group position={feeder}>
        <Box p={[0, 0.3, 0]} s={[1.5, 0.45, 0.8]} m={mat ?? FM.darkWood} />
        {Array.from({ length: food }, (_, k) => {
          const x = -0.5 + (k % 4) * 0.33;
          const z = k < 4 ? -0.15 : 0.15;
          return meat ? (
            <mesh key={k} position={[x, 0.6, z]} material={mat ?? FM.meat} castShadow>
              <sphereGeometry args={[0.15, 7, 5]} />
            </mesh>
          ) : (
            <mesh
              key={k}
              position={[x, 0.6, z]}
              rotation={[0, 0, Math.PI / 2]}
              material={mat ?? FM.carrot}
              castShadow
            >
              <coneGeometry args={[0.09, 0.42, 6]} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

function Garden({
  stock,
  timer,
  mat,
}: {
  stock: number;
  timer: number;
  mat?: Material | undefined;
}) {
  const growth = Math.min(1, (stock + timer / GARDEN_SECONDS) / GARDEN_MAX);
  const spots: [number, number][] = [];
  for (const z of [-1.1, 0, 1.1]) for (const x of [-2, -1, 0, 1, 2]) spots.push([x, z]);
  const leaves = Math.max(2, Math.round(growth * spots.length));
  const carrots = Math.min(spots.length, stock * 4);
  return (
    <group>
      <Box p={[0, 0.11, 0]} s={[5.6, 0.22, 3.6]} m={mat ?? FM.soil} />
      {[-1.1, 0, 1.1].map((z) => (
        <Box key={z} p={[0, 0.25, z]} s={[5.2, 0.08, 0.5]} m={mat ?? FM.soil} />
      ))}
      {spots.slice(0, leaves).map(([x, z], k) => (
        <mesh key={k} position={[x, 0.45, z]} material={mat ?? FM.leaf} castShadow>
          <coneGeometry args={[0.18, 0.45, 5]} />
        </mesh>
      ))}
      {spots.slice(0, carrots).map(([x, z], k) => (
        <mesh key={`c${k}`} position={[x + 0.12, 0.3, z]} material={mat ?? FM.carrot}>
          <sphereGeometry args={[0.13, 6, 5]} />
        </mesh>
      ))}
    </group>
  );
}

function Pond({ stock, mat }: { stock: number; mat?: Material | undefined }) {
  const fish = useRef<Group>(null);
  useFrame((state) => {
    if (fish.current) fish.current.rotation.y = state.clock.elapsedTime * 0.6;
  });
  const stones = Array.from({ length: 14 }, (_, k) => {
    const a = (k / 14) * Math.PI * 2;
    return [Math.cos(a) * 3.7, Math.sin(a) * 2.7] as const;
  });
  return (
    <group>
      <mesh
        position={[0, 0.07, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[3.5, 2.5, 1]}
        material={mat ?? FM.water}
      >
        <circleGeometry args={[1, 28]} />
      </mesh>
      {stones.map(([x, z], k) => (
        <mesh key={k} position={[x, 0.15, z]} material={mat ?? FM.stone} castShadow>
          <dodecahedronGeometry args={[0.38 + (k % 3) * 0.08]} />
        </mesh>
      ))}
      <group ref={fish}>
        {Array.from({ length: stock }, (_, k) => {
          const a = (k / Math.max(1, stock)) * Math.PI * 2;
          return (
            <Box
              key={k}
              p={[Math.cos(a) * 1.6, 0.04, Math.sin(a) * 1.1]}
              s={[0.45, 0.12, 0.18]}
              r={[0, -a, 0]}
              m={mat ?? FM.carrot}
            />
          );
        })}
      </group>
    </group>
  );
}

function Incubator({ eggs, mat }: { eggs: number; mat?: Material | undefined }) {
  return (
    <group>
      <Box p={[0, 1, 0]} s={[3, 2, 3]} m={mat ?? FM.white} />
      <mesh
        position={[0, 2.7, 0]}
        rotation={[0, Math.PI / 4, 0]}
        material={mat ?? FM.roofRed}
        castShadow
      >
        <coneGeometry args={[2.4, 1.4, 4]} />
      </mesh>
      <Box p={[0.6, 1.2, 1.52]} s={[1, 0.8, 0.06]} m={mat ?? FM.glow} />
      <Box p={[-0.7, 0.7, 1.52]} s={[0.8, 1.4, 0.06]} m={mat ?? FM.darkWood} />
      {!mat && eggs > 0 && <Label text={`🥚 ${eggs}`} y={4} scale={0.7} />}
    </group>
  );
}

function Trough({ mat }: { mat?: Material | undefined }) {
  return (
    <group>
      <Box p={[0, 0.25, 0]} s={[1.2, 0.5, 3.4]} m={mat ?? FM.darkWood} />
      <Box p={[0, 0.5, 0]} s={[0.95, 0.04, 3.15]} m={mat ?? FM.water} />
    </group>
  );
}

/** The water pump: a tank on legs, a pipe and a spout with a little pool under it. */
function Pump({ mat }: { mat?: Material | undefined }) {
  const legs: [number, number][] = [
    [-0.55, -0.55],
    [0.55, -0.55],
    [-0.55, 0.55],
    [0.55, 0.55],
  ];
  return (
    <group>
      {legs.map(([x, z]) => (
        <Box key={`${x}${z}`} p={[x, 0.9, z]} s={[0.16, 1.8, 0.16]} m={mat ?? FM.darkWood} />
      ))}
      <mesh position={[0, 2.35, 0]} material={mat ?? FM.flagBlue} castShadow>
        <cylinderGeometry args={[0.85, 0.85, 1.2, 14]} />
      </mesh>
      <mesh position={[0, 3.05, 0]} material={mat ?? FM.metal}>
        <coneGeometry args={[0.95, 0.35, 14]} />
      </mesh>
      <mesh position={[0.7, 1.2, 0.7]} material={mat ?? FM.metal}>
        <cylinderGeometry args={[0.07, 0.07, 2.2, 8]} />
      </mesh>
      <Box p={[0.7, 0.35, 1.0]} s={[0.12, 0.12, 0.6]} m={mat ?? FM.metal} />
      <mesh position={[0.7, 0.06, 1.25]} material={mat ?? FM.water}>
        <cylinderGeometry args={[0.45, 0.45, 0.06, 14]} />
      </mesh>
    </group>
  );
}

/** The auto-feeder: a wooden hopper with carrots and meat on top and a chute. */
function AutoFeeder({ mat }: { mat?: Material | undefined }) {
  return (
    <group>
      <Box p={[0, 0.9, 0]} s={[1.6, 1.8, 1.6]} m={mat ?? FM.wood} />
      <Box p={[0, 1.85, 0]} s={[1.8, 0.12, 1.8]} m={mat ?? FM.darkWood} />
      <Box p={[0, 0.5, 0.95]} s={[0.7, 0.12, 0.6]} r={[0.5, 0, 0]} m={mat ?? FM.metal} />
      <mesh position={[-0.35, 2.05, 0]} material={mat ?? FM.carrot}>
        <coneGeometry args={[0.18, 0.5, 8]} />
      </mesh>
      <mesh position={[0.35, 2.05, 0.1]} material={mat ?? FM.meat}>
        <sphereGeometry args={[0.24, 10, 8]} />
      </mesh>
      <mesh position={[0, 2.0, -0.4]} material={mat ?? FM.leaf}>
        <sphereGeometry args={[0.2, 8, 6]} />
      </mesh>
    </group>
  );
}

function Playground({ mat }: { mat?: Material | undefined }) {
  return (
    <group>
      <mesh position={[0.8, 0.6, 0.7]} material={mat ?? FM.ball} castShadow>
        <sphereGeometry args={[0.6, 16, 12]} />
      </mesh>
      <mesh
        position={[-0.7, 0.3, -0.6]}
        rotation={[0, 0.3, Math.PI / 2]}
        material={mat ?? FM.trunk}
        castShadow
      >
        <cylinderGeometry args={[0.3, 0.3, 2.6, 10]} />
      </mesh>
      <Box p={[0.9, 0.35, -1.1]} s={[1.6, 0.14, 1.1]} r={[-0.35, 0, 0]} m={mat ?? FM.wood} />
    </group>
  );
}

function Tree({ mat }: { mat?: Material | undefined }) {
  return (
    <group>
      <mesh position={[0, 0.8, 0]} material={mat ?? FM.trunk} castShadow>
        <cylinderGeometry args={[0.15, 0.22, 1.6, 7]} />
      </mesh>
      <mesh position={[0, 2.1, 0]} material={mat ?? FM.leaf} castShadow>
        <icosahedronGeometry args={[0.95, 0]} />
      </mesh>
    </group>
  );
}

function Flowers({ mat }: { mat?: Material | undefined }) {
  return (
    <group>
      <mesh position={[0, 0.07, 0]} material={mat ?? FM.soil} receiveShadow>
        <cylinderGeometry args={[0.85, 0.9, 0.14, 12]} />
      </mesh>
      {Array.from({ length: 7 }, (_, k) => {
        const a = (k / 6) * Math.PI * 2;
        const r = k === 6 ? 0 : 0.5;
        const h = 0.35 + (k % 3) * 0.08;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        return (
          <group key={k} position={[x, 0, z]}>
            <mesh position={[0, h / 2 + 0.1, 0]} material={mat ?? FM.leaf}>
              <cylinderGeometry args={[0.025, 0.025, h, 4]} />
            </mesh>
            {/* A flat flower: petals around a yellow middle. */}
            <mesh
              position={[0, h + 0.12, 0]}
              scale={[1, 0.25, 1]}
              material={mat ?? PETALS[k % PETALS.length] ?? FM.white}
            >
              <cylinderGeometry args={[0.17, 0.12, 0.3, 5]} />
            </mesh>
            <mesh position={[0, h + 0.17, 0]} material={mat ?? FM.carrot}>
              <sphereGeometry args={[0.06, 6, 4]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Lantern({ mat }: { mat?: Material | undefined }) {
  return (
    <group>
      <mesh position={[0, 1.1, 0]} material={mat ?? FM.darkWood} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 2.2, 6]} />
      </mesh>
      <Box p={[0, 2.35, 0]} s={[0.4, 0.45, 0.4]} m={mat ?? FM.glow} />
      <mesh position={[0, 2.7, 0]} rotation={[0, Math.PI / 4, 0]} material={mat ?? FM.darkWood}>
        <coneGeometry args={[0.38, 0.3, 4]} />
      </mesh>
    </group>
  );
}

function Fountain({ mat }: { mat?: Material | undefined }) {
  return (
    <group>
      <mesh position={[0, 0.3, 0]} material={mat ?? FM.stone} castShadow receiveShadow>
        <cylinderGeometry args={[1.7, 1.8, 0.6, 16]} />
      </mesh>
      <mesh position={[0, 0.62, 0]} material={mat ?? FM.water}>
        <cylinderGeometry args={[1.5, 1.5, 0.05, 16]} />
      </mesh>
      <mesh position={[0, 1.1, 0]} material={mat ?? FM.stone} castShadow>
        <cylinderGeometry args={[0.22, 0.3, 1.2, 8]} />
      </mesh>
      <mesh position={[0, 1.75, 0]} material={mat ?? FM.stone} castShadow>
        <cylinderGeometry args={[0.65, 0.3, 0.25, 12]} />
      </mesh>
      <mesh position={[0, 2.05, 0]} material={mat ?? FM.water}>
        <sphereGeometry args={[0.3, 10, 8]} />
      </mesh>
    </group>
  );
}

/** A stone longneck on a pedestal, with a golden plate. */
function DinoFigure({ m, scale = 1 }: { m: Material; scale?: number }) {
  return (
    <group scale={scale}>
      {/* body */}
      <mesh position={[0, 0.9, 0]} material={m} castShadow scale={[1.3, 0.75, 0.7]}>
        <sphereGeometry args={[0.6, 12, 8]} />
      </mesh>
      {/* neck and head */}
      <mesh position={[0.75, 1.55, 0]} rotation={[0, 0, -0.6]} material={m} castShadow>
        <cylinderGeometry args={[0.13, 0.22, 1.3, 8]} />
      </mesh>
      <mesh position={[1.15, 2.15, 0]} material={m} castShadow scale={[1.4, 0.8, 0.8]}>
        <sphereGeometry args={[0.2, 10, 8]} />
      </mesh>
      {/* tail */}
      <mesh position={[-1.05, 0.75, 0]} rotation={[0, 0, -1.25]} material={m} castShadow>
        <coneGeometry args={[0.18, 1.3, 8]} />
      </mesh>
      {/* legs */}
      {[
        [-0.4, -0.22],
        [-0.4, 0.22],
        [0.4, -0.22],
        [0.4, 0.22],
      ].map(([x, z], k) => (
        <mesh key={k} position={[x ?? 0, 0.3, z ?? 0]} material={m} castShadow>
          <cylinderGeometry args={[0.12, 0.13, 0.6, 7]} />
        </mesh>
      ))}
    </group>
  );
}

/** A grand dinosaur statue on a stone pedestal. */
function Statue({ mat }: { mat?: Material | undefined }) {
  return (
    <group>
      <Box p={[0, 0.35, 0]} s={[2.6, 0.7, 2.6]} m={mat ?? FM.stone} />
      <Box p={[0, 0.8, 0]} s={[2.2, 0.2, 2.2]} m={mat ?? FM.white} />
      <Box p={[0, 0.4, 1.31]} s={[0.9, 0.3, 0.04]} m={mat ?? FM.flagYellow} />
      <group position={[0, 0.9, 0]}>
        <DinoFigure m={mat ?? FM.white} />
      </group>
    </group>
  );
}

const RAINBOW = ['#e0453a', '#f08a24', '#f2c234', '#4f9a3a', '#3e7cb1', '#7a4fb0'].map(
  (c) => new MeshStandardMaterial({ color: c, roughness: 0.6 }),
);

/** A rainbow arch over a path: visitors and the hero walk under it. */
function Arch({ mat }: { mat?: Material | undefined }) {
  const W = 3 * CELL;
  const r = W / 2 - 0.5;
  return (
    <group>
      {[-1, 1].map((side) => (
        <Box key={side} p={[side * r, 1.1, 0]} s={[0.5, 2.2, 0.6]} m={mat ?? FM.white} />
      ))}
      {RAINBOW.map((m, k) => (
        <mesh key={k} position={[0, 2.2, 0]} material={mat ?? m} castShadow>
          <torusGeometry args={[r - 0.05 - k * 0.14, 0.07, 6, 24, Math.PI]} />
        </mesh>
      ))}
    </group>
  );
}

/** The grandest decoration: a big round pool where a stone dinosaur sprays water. */
function DinoFountain({ mat }: { mat?: Material | undefined }) {
  const spray = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = spray.current;
    if (!g) return;
    g.children.forEach((drop, k) => {
      const t = (clock.elapsedTime * 0.9 + k / g.children.length) % 1;
      // An arc from the dinosaur's mouth into the pool.
      drop.position.set(1.4 + t * 1.3, 3.1 + t * 1.2 - t * t * 3.2, 0);
    });
  });
  return (
    <group>
      <mesh position={[0, 0.3, 0]} material={mat ?? FM.stone} castShadow receiveShadow>
        <cylinderGeometry args={[2.8, 2.9, 0.6, 20]} />
      </mesh>
      <mesh position={[0, 0.62, 0]} material={mat ?? FM.water}>
        <cylinderGeometry args={[2.55, 2.55, 0.05, 20]} />
      </mesh>
      <mesh position={[0, 0.85, 0]} material={mat ?? FM.stone} castShadow>
        <cylinderGeometry args={[0.9, 1.1, 0.5, 12]} />
      </mesh>
      <group position={[-0.3, 1.1, 0]} scale={1.15}>
        <DinoFigure m={mat ?? FM.stone} />
      </group>
      {!mat && (
        <group ref={spray}>
          {Array.from({ length: 8 }, (_, k) => (
            <mesh key={k} material={FM.water}>
              <sphereGeometry args={[0.12, 6, 5]} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

/** A flat stone tile that visitors like to walk on. */
function Path({ mat }: { mat?: Material | undefined }) {
  return (
    <group>
      <Box p={[0, 0.04, 0]} s={[CELL, 0.08, CELL]} m={mat ?? FM.path} />
      {!mat && (
        <>
          <Box p={[-0.45, 0.09, -0.4]} s={[0.7, 0.04, 0.6]} m={FM.stone} />
          <Box p={[0.45, 0.09, 0.45]} s={[0.6, 0.04, 0.7]} m={FM.stone} />
        </>
      )}
    </group>
  );
}

/**
 * The lab: a round white building under a big glass dome. Inside the dome a glowing egg turns
 * on a stand; tanks of green liquid stand by the wall, tubes run up to the dome, an antenna
 * blinks on top. The flasks and the egg glow brighter at night (see setFarmNight).
 */
function Lab({ mat }: { mat?: Material | undefined }) {
  const egg = useRef<Group>(null);
  const tip = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (egg.current) egg.current.rotation.y = clock.elapsedTime * 0.6;
    if (tip.current) tip.current.visible = Math.sin(clock.elapsedTime * 3) > -0.2;
  });
  const front = CELL * 1.5 - 0.3;
  const tanks: V3[] = [
    [-2.15, 0, -1.2],
    [-2.15, 0, 0.2],
    [2.15, 0, -1.2],
  ];
  return (
    <group>
      {/* Stone footing and the round white hall. */}
      <mesh position={[0, 0.12, 0]} material={mat ?? FM.stone} receiveShadow>
        <cylinderGeometry args={[2.75, 2.85, 0.24, 8]} />
      </mesh>
      <mesh position={[0, 1.35, -0.1]} material={mat ?? FM.white} castShadow receiveShadow>
        <cylinderGeometry args={[2.05, 2.15, 2.3, 8]} />
      </mesh>
      <mesh position={[0, 2.55, -0.1]} material={mat ?? FM.metal}>
        <cylinderGeometry args={[2.2, 2.2, 0.16, 16]} />
      </mesh>
      {/* The glass dome and the glowing egg inside it. */}
      <mesh position={[0, 2.62, -0.1]} material={mat ?? FM.glass}>
        <sphereGeometry args={[2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[0, 2.95, -0.1]} material={mat ?? FM.metal}>
        <cylinderGeometry args={[0.35, 0.5, 0.55, 10]} />
      </mesh>
      <group ref={egg} position={[0, 3.6, -0.1]}>
        <mesh scale={[0.5, 0.68, 0.5]} material={mat ?? FM.potion}>
          <sphereGeometry args={[1, 14, 10]} />
        </mesh>
        <mesh position={[0.22, 0.2, 0.36]} material={mat ?? FM.white}>
          <sphereGeometry args={[0.08, 6, 5]} />
        </mesh>
      </group>
      {/* Antenna with a blinking light. */}
      <mesh position={[1.1, 4.4, -1.3]} material={mat ?? FM.metal}>
        <cylinderGeometry args={[0.05, 0.07, 2.6, 6]} />
      </mesh>
      <mesh position={[1.1, 5.2, -1.3]} rotation={[0, 0, Math.PI / 2]} material={mat ?? FM.metal}>
        <cylinderGeometry args={[0.03, 0.03, 0.9, 6]} />
      </mesh>
      <mesh ref={tip} position={[1.1, 5.75, -1.3]} material={mat ?? FM.alarm}>
        <sphereGeometry args={[0.12, 8, 6]} />
      </mesh>
      {/* Tanks of glowing liquid, with tubes up to the dome. */}
      {tanks.map(([x, , z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.95, 0]} material={mat ?? FM.potion}>
            <cylinderGeometry args={[0.32, 0.32, 1.3, 10]} />
          </mesh>
          <mesh position={[0, 1.05, 0]} material={mat ?? FM.glass}>
            <cylinderGeometry args={[0.4, 0.4, 1.7, 10]} />
          </mesh>
          <mesh position={[0, 1.95, 0]} material={mat ?? FM.metal}>
            <cylinderGeometry args={[0.42, 0.42, 0.12, 10]} />
          </mesh>
          <mesh position={[-Math.sign(x) * 0.0, 2.35, 0]} material={mat ?? FM.metal}>
            <cylinderGeometry args={[0.07, 0.07, 0.8, 6]} />
          </mesh>
          <mesh
            position={[-Math.sign(x) * 0.25, 2.75, 0]}
            rotation={[0, 0, Math.PI / 2]}
            material={mat ?? FM.metal}
          >
            <cylinderGeometry args={[0.07, 0.07, 0.6, 6]} />
          </mesh>
        </group>
      ))}
      {/* The door in a little porch, a round window with flasks. */}
      <Box p={[-0.7, 1.05, front - 0.75]} s={[1.5, 2.1, 1.1]} m={mat ?? FM.white} />
      <Box p={[-0.7, 2.15, front - 0.7]} s={[1.75, 0.14, 1.3]} m={mat ?? FM.metal} />
      <Box p={[-0.7, 0.9, front - 0.18]} s={[0.95, 1.75, 0.06]} m={mat ?? FM.darkWood} />
      <Box p={[1.05, 1.5, 1.8]} s={[1.2, 0.8, 0.06]} m={mat ?? FM.glow} r={[0, 0.38, 0]} />
      {[0.7, 1.05, 1.4].map((x, i) => (
        <mesh key={x} position={[x, 1.2 + i * 0.05, 2.05 - i * 0.12]} material={mat ?? FM.potion}>
          <sphereGeometry args={[0.13, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
}

/** The watchtower: four tall legs, a lookout with a bell and a lamp under a roof. */
function Tower({ mat }: { mat?: Material | undefined }) {
  const legs: [number, number][] = [
    [-0.75, -0.75],
    [0.75, -0.75],
    [-0.75, 0.75],
    [0.75, 0.75],
  ];
  return (
    <group>
      {legs.map(([x, z]) => (
        <Box key={`${x}${z}`} p={[x, 2.2, z]} s={[0.22, 4.4, 0.22]} m={mat ?? FM.wood} />
      ))}
      <Box p={[0, 1.6, 0.76]} s={[1.6, 0.12, 0.08]} m={mat ?? FM.wood} />
      <Box p={[0, 4.45, 0]} s={[2.1, 0.16, 2.1]} m={mat ?? FM.wood} />
      {[-1, 1].map((side) => (
        <Box key={side} p={[side * 1, 4.85, 0]} s={[0.08, 0.6, 2.1]} m={mat ?? FM.wood} />
      ))}
      <Box p={[0, 4.85, -1]} s={[2.1, 0.6, 0.08]} m={mat ?? FM.wood} />
      <mesh
        position={[0, 6.1, 0]}
        rotation={[0, Math.PI / 4, 0]}
        material={mat ?? FM.roofRed}
        castShadow
      >
        <coneGeometry args={[1.8, 1.1, 4]} />
      </mesh>
      <mesh position={[0, 5.3, 0]} material={mat ?? FM.glow}>
        <sphereGeometry args={[0.22, 10, 8]} />
      </mesh>
      <mesh position={[0.55, 5.15, 0.55]} material={mat ?? FM.stone}>
        <coneGeometry args={[0.2, 0.32, 10, 1, true]} />
      </mesh>
    </group>
  );
}

const FLAGS = [
  { x: -1.45, flag: FM.flagBlue },
  { x: 0.55, flag: FM.flagYellow },
];

/** A visitor standing in line (only for the eyes). */
function Waiting({ p, shirt }: { p: V3; shirt: Material }) {
  return (
    <group position={p} rotation={[0, Math.PI, 0]}>
      <Box p={[-0.11, 0.35, 0]} s={[0.15, 0.7, 0.16]} m={FM.jeans} />
      <Box p={[0.11, 0.35, 0]} s={[0.15, 0.7, 0.16]} m={FM.jeans} />
      <Box p={[0, 0.98, 0]} s={[0.46, 0.6, 0.28]} m={shirt} />
      <mesh position={[0, 1.47, 0]} material={FM.skin} castShadow>
        <sphereGeometry args={[0.19, 10, 8]} />
      </mesh>
    </group>
  );
}

/**
 * The ticket booth: a striped booth with an awning and a glowing window, a turnstile and
 * flags. While coins wait in it, a few visitors stand in line in front.
 */
function Kassa({ stock, mat }: { stock: number; mat?: Material | undefined }) {
  const kassaSign = useText().t('ui.kassa');
  const turn = useRef<Group>(null);
  useFrame((_, dt) => {
    if (turn.current && stock > 0) turn.current.rotation.y += dt * 1.2;
  });
  const queue = mat ? 0 : Math.min(3, Math.ceil(stock / 4));
  return (
    <group>
      {/* The booth, with red and white stripes. */}
      <Box p={[-0.45, 1.15, -0.35]} s={[2.2, 2.3, 2.2]} m={mat ?? FM.white} />
      {[-1.3, -0.45, 0.4].map((x) => (
        <Box key={x} p={[x, 1.15, 0.77]} s={[0.42, 2.3, 0.04]} m={mat ?? FM.roofRed} />
      ))}
      <Box p={[-0.45, 1.5, 0.8]} s={[1.3, 0.75, 0.05]} m={mat ?? FM.glow} />
      <Box p={[-0.45, 1.0, 1.0]} s={[1.6, 0.1, 0.45]} m={mat ?? FM.wood} />
      {/* Striped awning. */}
      {[-1.25, -0.72, -0.18, 0.35].map((x, k) => (
        <Box
          key={x}
          p={[x, 2.4, 1.1]}
          s={[0.54, 0.07, 0.9]}
          r={[0.4, 0, 0]}
          m={mat ?? (k % 2 === 0 ? FM.roofRed : FM.white)}
        />
      ))}
      <Box p={[-0.45, 2.38, -0.35]} s={[2.4, 0.16, 2.4]} m={mat ?? FM.roofRed} />
      {/* Flags on the roof. */}
      {FLAGS.map(({ x, flag }) => (
        <group key={x} position={[x, 2.45, -1.35]}>
          <mesh position={[0, 0.7, 0]} material={mat ?? FM.metal}>
            <cylinderGeometry args={[0.03, 0.03, 1.4, 6]} />
          </mesh>
          <mesh position={[0.25, 1.2, 0]} rotation={[0, 0, -Math.PI / 2]} material={mat ?? flag}>
            <coneGeometry args={[0.2, 0.5, 3]} />
          </mesh>
        </group>
      ))}
      {/* The turnstile beside the booth. */}
      <Box p={[1.3, 0.5, 0.4]} s={[0.3, 1, 0.3]} m={mat ?? FM.metal} />
      <group ref={turn} position={[1.3, 0.85, 0.4]}>
        {[0, 1, 2].map((k) => (
          <mesh
            key={k}
            rotation={[0, (k * Math.PI * 2) / 3, Math.PI / 2]}
            position={[
              Math.cos((k * Math.PI * 2) / 3) * 0.32,
              0,
              -Math.sin((k * Math.PI * 2) / 3) * 0.32,
            ]}
            material={mat ?? FM.metal}
          >
            <cylinderGeometry args={[0.03, 0.03, 0.62, 6]} />
          </mesh>
        ))}
      </group>
      {Array.from({ length: queue }, (_, k) => (
        <Waiting
          key={k}
          p={[-0.45 + (k % 2 === 0 ? -0.2 : 0.25), 0, 1.55 + k * 0.7]}
          shirt={SHIRT_MATS[k] ?? FM.white}
        />
      ))}
      {!mat && <Label text={stock > 0 ? `🎟️ 🪙${stock}` : kassaSign} y={4.4} scale={0.8} />}
    </group>
  );
}

export interface FarmModelProps {
  kind: FarmKind;
  stock?: number;
  timer?: number;
  /** For a pen: the sign over the gate. */
  label?: string;
  eggs?: number;
  /** Draws everything with this material (the see-through preview). */
  mat?: Material | undefined;
}

/** One farm building, drawn around its middle, before turning (a pen's gate faces +z). */
export function FarmModel({
  kind,
  stock = 0,
  timer = 0,
  label = '',
  eggs = 0,
  mat,
}: FarmModelProps) {
  const item = ITEM[kind];
  switch (kind) {
    case 'penPlants':
    case 'penMeat':
    case 'penPool':
      return (
        <Pen
          w={item.w}
          d={item.d}
          meat={kind !== 'penPlants'}
          pool={kind === 'penPool'}
          stock={stock}
          label={label || item.emoji}
          mat={mat}
        />
      );
    case 'garden':
      return <Garden stock={stock} timer={timer} mat={mat} />;
    case 'pond':
      return <Pond stock={stock} mat={mat} />;
    case 'incubator':
      return <Incubator eggs={eggs} mat={mat} />;
    case 'trough':
      return <Trough mat={mat} />;
    case 'playground':
      return <Playground mat={mat} />;
    case 'tree':
      return <Tree mat={mat} />;
    case 'flowers':
      return <Flowers mat={mat} />;
    case 'lantern':
      return <Lantern mat={mat} />;
    case 'fountain':
      return <Fountain mat={mat} />;
    case 'statue':
      return <Statue mat={mat} />;
    case 'arch':
      return <Arch mat={mat} />;
    case 'dinoFountain':
      return <DinoFountain mat={mat} />;
    case 'path':
      return <Path mat={mat} />;
    case 'kassa':
      return <Kassa stock={stock} mat={mat} />;
    case 'tower':
      return <Tower mat={mat} />;
    case 'lab':
      return <Lab mat={mat} />;
    case 'pump':
      return <Pump mat={mat} />;
    case 'autoFeeder':
      return <AutoFeeder mat={mat} />;
  }
}
