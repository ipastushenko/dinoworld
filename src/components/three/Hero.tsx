import { forwardRef } from 'react';
import type { Group } from 'three';

/** The explorer. Its parent moves it; legs are animated by name ("legL"/"legR"). */
export const Hero = forwardRef<Group>(function Hero(_props, ref) {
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
      <mesh position={[0, 1.15, -0.28]} castShadow>
        <boxGeometry args={[0.45, 0.55, 0.22]} />
        <meshStandardMaterial color="#7a4e2a" />
      </mesh>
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
      <mesh position={[0, 2.0, 0]} castShadow>
        <cylinderGeometry args={[0.45, 0.45, 0.05, 20]} />
        <meshStandardMaterial color="#c8b37a" />
      </mesh>
      <mesh position={[0, 2.12, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.26, 0.22, 16]} />
        <meshStandardMaterial color="#c8b37a" />
      </mesh>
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
