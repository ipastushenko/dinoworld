import { MeshDepthMaterial } from 'three';

/**
 * The shadow shader for all copied things. three draws every shadow with one depth material;
 * shared between plain things and copied ones it works its shader out again at every switch
 * (several times a frame). Copied things get their own.
 */
export const INSTANCED_DEPTH = new MeshDepthMaterial();
