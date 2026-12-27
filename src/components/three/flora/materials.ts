/**
 * One material per class of flora: the colours live in the shapes' vertices and in each
 * copy's colour, so hundreds of shapes need only these few shaders.
 */
import { DoubleSide, MeshLambertMaterial, MeshStandardMaterial } from 'three';

import { glowCapPatch } from '../landLight';
import { windPatch } from '../seeThrough';

/** Whole trees (trunk and crown in one shape): they sway a little and let the hero be seen. */
export const floraTreeMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
floraTreeMaterial.onBeforeCompile = windPatch(0.035);

/** Big rocks: flat faces, no wind. */
export const floraRockMaterial = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  flatShading: true,
});

/** Logs, old stones, bones and giant fungi seen from far: they melt away at the fog. */
export const floraMediumMaterial = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.95,
  side: DoubleSide,
});
floraMediumMaterial.onBeforeCompile = windPatch(0.02, false, 'medium');

/** Small things close by (cheaper light): they melt away a few tens of metres off. */
export const floraSmallMaterial = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
const smallWind = windPatch(0.12, false, 'small');
floraSmallMaterial.onBeforeCompile = (shader) => {
  smallWind(shader);
  glowCapPatch(shader);
};
floraSmallMaterial.customProgramCacheKey = () => 'flora-small-glow';
