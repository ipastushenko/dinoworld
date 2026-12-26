import { AdditiveBlending } from 'three';

import { glowTexture } from './sprites';

/**
 * A warm light seen around a fire or a lamp, drawn as a soft sprite instead of a real light:
 * a real light that comes and goes makes three.js rebuild every shader, and the game jerks.
 */
export function Glow({
  color,
  size,
  position = [0, 0, 0],
  opacity = 0.7,
}: {
  color: string;
  size: number;
  position?: [number, number, number];
  opacity?: number;
}) {
  return (
    <sprite position={position} scale={[size, size, 1]}>
      <spriteMaterial
        map={glowTexture()}
        color={color}
        transparent
        opacity={opacity}
        blending={AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  );
}
