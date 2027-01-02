import type { Material } from 'three';

/**
 * Materials of things that come into sight only later (bridges, paw prints, chests, ruins, farm
 * buildings...). MaterialWarmers draws each once at the start, unseen, so its shaders are built
 * then and not on the way, when the first bridge or chest comes near.
 */
export const WARM_LIST: Material[] = [];
const seen = new Set<string>();

/**
 * Puts a material on the warm list and gives it back. One per shader is enough (some are made
 * once per building), so a material whose shader is already listed is not added.
 */
export function warmLater<M extends Material>(material: M): M {
  const m = material as M & { vertexColors?: boolean; flatShading?: boolean };
  const key = [
    m.type,
    m.customProgramCacheKey(),
    m.side,
    m.transparent,
    m.vertexColors,
    m.flatShading,
  ].join('|');
  if (!seen.has(key)) {
    seen.add(key);
    WARM_LIST.push(material);
  }
  return material;
}

/** Materials drawn as points (sparks, smoke puffs): warmed as points, whose shader differs. */
export const WARM_POINTS: Material[] = [];

/** Puts a points material on the warm list and gives it back. */
export function warmPointsLater<M extends Material>(material: M): M {
  if (!WARM_POINTS.includes(material)) WARM_POINTS.push(material);
  return material;
}
