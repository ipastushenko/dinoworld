import { memo, useMemo } from 'react';

import { placePoint, STONE_RING, STONES, type MysterySite } from '@/game/world3d/mystery';
import type { World } from '@/game/world3d/world';

import { hash } from './util';

const BONE = '#e6dcc2';
const BONE_DARK = '#b9ac8c';
const STONE = '#8b8a84';
const MOSS = '#5f7d3a';
const TWIG = '#7a5a35';
const SHELL = '#f4efe2';

/** Height of the ground at a point of the place, from its middle. */
function useGround(world: World, site: MysterySite) {
  return useMemo(() => {
    const h0 = world.height(site.x, site.z);
    return {
      h0,
      y: (side: number, along: number) => {
        const p = placePoint(site, side, along);
        return world.height(p.x, p.z) - h0;
      },
    };
  }, [world, site]);
}

/** A giant skeleton half in the grass: skull, spine, tall ribs (some broken), a tail. */
function Bones({ site, y }: { site: MysterySite; y: (s: number, a: number) => number }) {
  const ribs = [-3, -1.5, 0, 1.5, 3];
  return (
    <>
      {Array.from({ length: 11 }, (_, i) => {
        const along = -4.5 + i;
        return (
          <mesh key={`v${i}`} position={[0, y(0, along) + 0.35, along]} castShadow>
            <sphereGeometry args={[0.38 - Math.abs(i - 5) * 0.015, 8, 6]} />
            <meshStandardMaterial color={BONE} roughness={0.85} />
          </mesh>
        );
      })}
      {ribs.map((along, i) => {
        const broken = hash(site.x + i, site.z) < 0.35;
        return (
          <mesh
            key={`r${i}`}
            position={[0, y(0, along) - 0.1, along]}
            rotation={[0, 0, broken ? 0.4 : 0]}
            castShadow
          >
            <torusGeometry args={[1.9, 0.12, 6, 18, broken ? Math.PI * 0.62 : Math.PI]} />
            <meshStandardMaterial color={BONE} roughness={0.85} />
          </mesh>
        );
      })}
      {/* The skull with its long jaw and dark eye holes. */}
      <group position={[0, y(0, 5.6) + 0.7, 5.6]} rotation={[0.15, 0, 0]}>
        <mesh scale={[1.1, 0.8, 1.6]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color={BONE} roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.45, 1.1]} scale={[0.7, 0.25, 1.1]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={BONE_DARK} roughness={0.9} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.55, 0.25, 0.75]}>
            <sphereGeometry args={[0.22, 8, 6]} />
            <meshStandardMaterial color="#3a3226" roughness={1} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`h${s}`} position={[s * 0.45, 0.7, 0.2]} rotation={[-0.5, 0, s * -0.3]}>
            <coneGeometry args={[0.16, 0.9, 6]} />
            <meshStandardMaterial color={BONE} roughness={0.85} />
          </mesh>
        ))}
      </group>
      {/* The tail: smaller and smaller bones. */}
      {Array.from({ length: 6 }, (_, i) => {
        const along = -5.4 - i * 0.65;
        const side = Math.sin(i * 0.7) * 0.6;
        return (
          <mesh key={`t${i}`} position={[side, y(side, along) + 0.22, along]}>
            <sphereGeometry args={[0.28 - i * 0.035, 7, 5]} />
            <meshStandardMaterial color={BONE} roughness={0.85} />
          </mesh>
        );
      })}
      {/* Loose bones in the grass. */}
      {[0, 1, 2].map((i) => {
        const side = 3 + hash(site.z, i) * 1.5;
        const along = -2 + i * 2.2;
        return (
          <mesh
            key={`l${i}`}
            position={[side, y(side, along) + 0.12, along]}
            rotation={[0, hash(i, site.x) * 3, Math.PI / 2]}
          >
            <capsuleGeometry args={[0.1, 0.9, 3, 6]} />
            <meshStandardMaterial color={BONE_DARK} roughness={0.9} />
          </mesh>
        );
      })}
    </>
  );
}

/** A ring of old standing stones with moss on top; one has fallen; a carved egg glows faint. */
function Stones({ site, y }: { site: MysterySite; y: (s: number, a: number) => number }) {
  return (
    <>
      {Array.from({ length: STONES }, (_, i) => {
        const a = (i / STONES) * Math.PI * 2;
        const side = Math.sin(a) * STONE_RING;
        const along = Math.cos(a) * STONE_RING;
        const fallen = i === Math.floor(hash(site.x, site.z) * STONES);
        const tall = 2.1 + hash(i, site.z) * 1.1;
        return (
          <group
            key={i}
            position={[side, y(side, along) + (fallen ? 0.3 : tall / 2 - 0.15), along]}
            rotation={[fallen ? Math.PI / 2 - 0.1 : (hash(site.x, i) - 0.5) * 0.12, a, 0]}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1, tall, 0.55]} />
              <meshStandardMaterial color={STONE} roughness={0.95} flatShading />
            </mesh>
            <mesh position={[0, tall / 2 - 0.05, 0]}>
              <boxGeometry args={[1.04, 0.14, 0.6]} />
              <meshStandardMaterial color={MOSS} roughness={1} />
            </mesh>
            {i === 0 && (
              // The carving: an egg with rays of light around it.
              <group position={[0, 0.2, -0.29]} rotation={[0, Math.PI, 0]}>
                <mesh scale={[0.18, 0.25, 1]}>
                  <circleGeometry args={[1, 16]} />
                  <meshStandardMaterial
                    color="#ffe39a"
                    emissive="#d9a62a"
                    emissiveIntensity={0.5}
                  />
                </mesh>
                {Array.from({ length: 8 }, (_, k) => (
                  <mesh
                    key={k}
                    position={[
                      Math.sin((k / 8) * Math.PI * 2) * 0.36,
                      Math.cos((k / 8) * Math.PI * 2) * 0.42,
                      0,
                    ]}
                    rotation={[0, 0, -(k / 8) * Math.PI * 2]}
                  >
                    <planeGeometry args={[0.04, 0.14]} />
                    <meshStandardMaterial
                      color="#ffe39a"
                      emissive="#d9a62a"
                      emissiveIntensity={0.4}
                    />
                  </mesh>
                ))}
              </group>
            )}
          </group>
        );
      })}
      {/* A low flat stone like a table, off the middle. */}
      <mesh position={[0, y(0, 1.8) + 0.25, 1.8]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.5, 1]} />
        <meshStandardMaterial color="#7d7b74" roughness={0.95} flatShading />
      </mesh>
    </>
  );
}

/** The lost expedition's last camp: a sagging tent, a cold fire, crates, a barrel, a lantern. */
function Camp({ y }: { y: (s: number, a: number) => number }) {
  return (
    <>
      <group position={[-2.6, y(-2.6, 1.2), 1.2]} rotation={[0.08, 0.6, -0.12]}>
        <mesh position={[0, 0.95, 0]} castShadow>
          <coneGeometry args={[1.7, 1.9, 4, 1, true]} />
          <meshStandardMaterial color="#b3a173" roughness={0.95} side={2} />
        </mesh>
        <mesh position={[0, 1.95, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.5]} />
          <meshStandardMaterial color="#5a4632" />
        </mesh>
      </group>
      {/* The cold fire: a ring of stones, black logs, ash. */}
      <group position={[-0.2, y(-0.2, -0.2), -0.2]}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh
            key={i}
            position={[
              Math.sin((i / 8) * Math.PI * 2) * 0.6,
              0.08,
              Math.cos((i / 8) * Math.PI * 2) * 0.6,
            ]}
          >
            <dodecahedronGeometry args={[0.15]} />
            <meshStandardMaterial color="#77736b" roughness={1} flatShading />
          </mesh>
        ))}
        {[0, 1.2, 2.3].map((r) => (
          <mesh key={r} position={[0, 0.08, 0]} rotation={[0, r, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.07, 0.8, 6]} />
            <meshStandardMaterial color="#26211c" roughness={1} />
          </mesh>
        ))}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.45, 12]} />
          <meshStandardMaterial color="#5c5853" roughness={1} />
        </mesh>
      </group>
      <group position={[2.2, y(2.2, -1.4), -1.4]} rotation={[0, 0.3, 0]}>
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[0.9, 0.8, 0.8]} />
          <meshStandardMaterial color="#8a6a44" roughness={0.9} />
        </mesh>
        <mesh position={[0.1, 0.95, 0]}>
          <boxGeometry args={[0.5, 0.3, 0.5]} />
          <meshStandardMaterial color="#7a5c3a" roughness={0.9} />
        </mesh>
        {/* An old lantern, its glass dusty. */}
        <mesh position={[-0.25, 0.95, 0.1]}>
          <cylinderGeometry args={[0.09, 0.11, 0.26, 8]} />
          <meshStandardMaterial color="#c9b98a" emissive="#5a4a20" emissiveIntensity={0.3} />
        </mesh>
      </group>
      <mesh position={[2.4, y(2.4, 1.6) + 0.45, 1.6]} rotation={[0, 0, 0.1]} castShadow>
        <cylinderGeometry args={[0.4, 0.4, 0.9, 10]} />
        <meshStandardMaterial color="#6e5236" roughness={0.9} />
      </mesh>
      <mesh position={[0.4, y(0.4, 2) + 0.2, 2]} rotation={[0, 1.4, Math.PI / 2]}>
        <cylinderGeometry args={[0.2, 0.22, 2, 8]} />
        <meshStandardMaterial color="#6b4f31" roughness={0.95} />
      </mesh>
      {/* A pole with a torn flag. */}
      <group position={[-4.3, y(-4.3, -1.5), -1.5]}>
        <mesh position={[0, 1.4, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 2.8]} />
          <meshStandardMaterial color="#5a4632" />
        </mesh>
        <mesh position={[0.35, 2.5, 0]} rotation={[0, 0, -0.1]}>
          <planeGeometry args={[0.7, 0.4]} />
          <meshStandardMaterial color="#b8573c" side={2} roughness={0.9} />
        </mesh>
      </group>
    </>
  );
}

/** Old nests of twigs: a big one with broken shells inside, two smaller ones. */
function Nests({ site, y }: { site: MysterySite; y: (s: number, a: number) => number }) {
  const nests: [number, number, number][] = [
    [0, 0, 1.8],
    [4.2, 2.2, 1.1],
    [-3.6, 3, 1],
  ];
  return (
    <>
      {nests.map(([side, along, r], n) => (
        <group key={n} position={[side, y(side, along), along]}>
          <mesh position={[0, 0.25, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <torusGeometry args={[r, r * 0.28, 6, 16]} />
            <meshStandardMaterial color={TWIG} roughness={1} flatShading />
          </mesh>
          <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[r, 14]} />
            <meshStandardMaterial color="#5e4528" roughness={1} />
          </mesh>
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2 + n;
            return (
              <mesh
                key={i}
                position={[Math.sin(a) * r * 1.05, 0.45, Math.cos(a) * r * 1.05]}
                rotation={[0.6, a, 0.3]}
              >
                <cylinderGeometry args={[0.03, 0.03, r * 0.9, 4]} />
                <meshStandardMaterial color={TWIG} roughness={1} />
              </mesh>
            );
          })}
          {/* Broken shells. */}
          {Array.from({ length: n === 0 ? 4 : 2 }, (_, i) => {
            const a = i * 2.2 + hash(site.x, n);
            const d = r * 0.45;
            return (
              <mesh
                key={`s${i}`}
                position={[Math.sin(a) * d, 0.16, Math.cos(a) * d]}
                rotation={[hash(i, n) * 2, a, 0.4]}
              >
                <sphereGeometry args={[0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
                <meshStandardMaterial color={SHELL} roughness={0.7} side={2} />
              </mesh>
            );
          })}
        </group>
      ))}
    </>
  );
}

/** A mystery place in the wild (see mystery.ts). */
export const MysteryView = memo(function MysteryView({
  world,
  site,
}: {
  world: World;
  site: MysterySite;
}) {
  const { h0, y } = useGround(world, site);
  return (
    <group position={[site.x, h0, site.z]} rotation={[0, site.angle, 0]}>
      {site.kind === 'bones' && <Bones site={site} y={y} />}
      {site.kind === 'stones' && <Stones site={site} y={y} />}
      {site.kind === 'camp' && <Camp y={y} />}
      {site.kind === 'nest' && <Nests site={site} y={y} />}
    </group>
  );
});
