import { forwardRef } from 'react';
import type { Group } from 'three';

import { createOutfit, type HatId, type Outfit, type PackId } from '@/game/outfit';

/** The hat on the explorer's head (the head top is at about y = 2.0). */
function Hat({ id }: { id: HatId }) {
  switch (id) {
    case 'safari':
      return (
        <group>
          <mesh position={[0, 2.0, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.45, 0.05, 20]} />
            <meshStandardMaterial color="#c8b37a" />
          </mesh>
          <mesh position={[0, 2.12, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.26, 0.22, 16]} />
            <meshStandardMaterial color="#c8b37a" />
          </mesh>
        </group>
      );
    case 'cap':
      return (
        <group>
          <mesh position={[0, 1.98, 0]} castShadow>
            <sphereGeometry args={[0.28, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#e0453a" />
          </mesh>
          <mesh position={[0, 1.98, 0.3]} castShadow>
            <boxGeometry args={[0.36, 0.03, 0.22]} />
            <meshStandardMaterial color="#e0453a" />
          </mesh>
        </group>
      );
    case 'top':
      return (
        <group>
          <mesh position={[0, 2.0, 0]} castShadow>
            <cylinderGeometry args={[0.38, 0.38, 0.04, 20]} />
            <meshStandardMaterial color="#222" />
          </mesh>
          <mesh position={[0, 2.25, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 0.48, 16]} />
            <meshStandardMaterial color="#222" />
          </mesh>
          <mesh position={[0, 2.06, 0]}>
            <cylinderGeometry args={[0.225, 0.225, 0.07, 16]} />
            <meshStandardMaterial color="#c8503f" />
          </mesh>
        </group>
      );
    case 'hood':
      return (
        <group>
          <mesh position={[0, 1.86, -0.02]} castShadow>
            <sphereGeometry args={[0.33, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            <meshStandardMaterial color="#4f9a3a" />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} position={[0, 2.18 - k * 0.1, -0.12 - k * 0.07]} rotation={[-0.5, 0, 0]}>
              <coneGeometry args={[0.06, 0.16, 4]} />
              <meshStandardMaterial color="#f2c234" />
            </mesh>
          ))}
          {[-0.12, 0.12].map((x) => (
            <mesh key={x} position={[x, 2.08, 0.24]}>
              <sphereGeometry args={[0.05, 8, 6]} />
              <meshStandardMaterial color="#fff" />
            </mesh>
          ))}
        </group>
      );
    case 'crown':
      return (
        <group>
          <mesh position={[0, 2.08, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 0.16, 16, 1, true]} />
            <meshStandardMaterial color="#f2c234" metalness={0.6} roughness={0.3} side={2} />
          </mesh>
          {[0, 1, 2, 3, 4].map((k) => {
            const a = (k / 5) * Math.PI * 2;
            return (
              <mesh key={k} position={[Math.sin(a) * 0.22, 2.22, Math.cos(a) * 0.22]}>
                <coneGeometry args={[0.05, 0.14, 4]} />
                <meshStandardMaterial color="#f2c234" metalness={0.6} roughness={0.3} />
              </mesh>
            );
          })}
          <mesh position={[0, 2.1, 0.24]}>
            <sphereGeometry args={[0.04, 8, 6]} />
            <meshStandardMaterial color="#e0453a" emissive="#a01010" />
          </mesh>
        </group>
      );
  }
}

/** The backpack on the explorer's back. */
function Pack({ id }: { id: PackId }) {
  switch (id) {
    case 'leather':
      return (
        <mesh position={[0, 1.15, -0.28]} castShadow>
          <boxGeometry args={[0.45, 0.55, 0.22]} />
          <meshStandardMaterial color="#7a4e2a" />
        </mesh>
      );
    case 'dino':
      return (
        <group position={[0, 1.15, -0.3]}>
          <mesh castShadow scale={[1, 1.1, 0.7]}>
            <sphereGeometry args={[0.28, 12, 10]} />
            <meshStandardMaterial color="#4f9a3a" />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[0, 0.25 - k * 0.2, -0.2]} rotation={[-0.4, 0, 0]}>
              <coneGeometry args={[0.07, 0.18, 4]} />
              <meshStandardMaterial color="#f2c234" />
            </mesh>
          ))}
          <mesh position={[0, -0.32, -0.12]} rotation={[0.9, 0, 0]}>
            <coneGeometry args={[0.08, 0.3, 6]} />
            <meshStandardMaterial color="#4f9a3a" />
          </mesh>
        </group>
      );
    case 'rocket':
      return (
        <group position={[0, 1.2, -0.3]}>
          {[-0.13, 0.13].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.11, 0.11, 0.55, 10]} />
                <meshStandardMaterial color="#d8dde0" metalness={0.4} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.36, 0]}>
                <coneGeometry args={[0.11, 0.18, 10]} />
                <meshStandardMaterial color="#e0453a" />
              </mesh>
              <mesh position={[0, -0.33, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.08, 0.14, 8]} />
                <meshStandardMaterial color="#ffb347" emissive="#ff7a1a" emissiveIntensity={1} />
              </mesh>
            </group>
          ))}
        </group>
      );
    case 'golden':
      return (
        <mesh position={[0, 1.15, -0.28]} castShadow>
          <boxGeometry args={[0.45, 0.55, 0.22]} />
          <meshStandardMaterial color="#f2c234" metalness={0.7} roughness={0.25} />
        </mesh>
      );
  }
}

/** The explorer. Its parent moves it; legs are animated by name ("legL"/"legR"). */
export const Hero = forwardRef<Group, { outfit?: Outfit }>(function Hero(
  { outfit = createOutfit() },
  ref,
) {
  return (
    <group ref={ref}>
      <mesh name="legL" position={[-0.15, 0.4, 0]} castShadow>
        <boxGeometry args={[0.2, 0.8, 0.22]} />
        <meshStandardMaterial color="#4b5d3a" />
      </mesh>
      <mesh name="legR" position={[0.15, 0.4, 0]} castShadow>
        <boxGeometry args={[0.2, 0.8, 0.22]} />
        <meshStandardMaterial color="#4b5d3a" />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <boxGeometry args={[0.6, 0.75, 0.35]} />
        <meshStandardMaterial color="#d9a441" flatShading />
      </mesh>
      <Pack id={outfit.pack} />
      {/* Sleep-dart gun held in front */}
      <group position={[0.32, 1.12, 0.25]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.75, 8]} />
          <meshStandardMaterial color="#5a6470" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.4]}>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshStandardMaterial color="#b48cff" emissive="#7a3aff" emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[0, -0.12, -0.15]}>
          <boxGeometry args={[0.08, 0.2, 0.12]} />
          <meshStandardMaterial color="#6b4423" />
        </mesh>
      </group>
      <mesh position={[0, 1.78, 0]} castShadow>
        <sphereGeometry args={[0.27, 16, 12]} />
        <meshStandardMaterial color="#f2c9a0" />
      </mesh>
      <Hat id={outfit.hat} />
      <mesh position={[0.1, 1.8, 0.24]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh position={[-0.1, 1.8, 0.24]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color="#222" />
      </mesh>
    </group>
  );
});
