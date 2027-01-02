import { Raycaster, Vector3, type Camera, type Material, type Object3D } from 'three';

/** Something drawn between the camera and the hero: its name and how far along the line. */
export interface Blocker {
  /** The object's own name and its named parents (or its kind). */
  name: string;
  /** From the camera (0) to the hero (1). */
  at: number;
  /** Which line: to the feet, the chest or the head. */
  line: 'feet' | 'chest' | 'head';
}

const ray = new Raycaster();
const from = new Vector3();
const to = new Vector3();
const dir = new Vector3();

const HERO_PARTS = ['valley-hero', 'valley-mount', 'valley-buddy'];

function shown(o: Object3D, camera: Camera): boolean {
  if (!o.layers.test(camera.layers)) return false;
  for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

function named(o: Object3D): string {
  const names: string[] = [];
  for (let p: Object3D | null = o; p && names.length < 3; p = p.parent)
    if (p.name) names.push(p.name);
  return names.join(' < ') || o.type;
}

function partOfHero(o: Object3D): boolean {
  for (let p: Object3D | null = o; p; p = p.parent) if (HERO_PARTS.includes(p.name)) return true;
  return false;
}

/** Drawn solid: not see-through, not a picture on a glass, writing colour and depth. */
function solid(m: Material | Material[], at: number): boolean {
  const one = Array.isArray(m) ? m[0] : m;
  if (!one) return false;
  if (!one.colorWrite || !one.depthWrite || !one.visible) return false;
  if (one.transparent && one.opacity < 0.6) return false;
  // Rock and plants that thin out round the line of sight (plantMaterial `see`): all but the
  // last tenth of the way next to the hero.
  if (one.userData.see === true && at < 0.9) return false;
  return true;
}

/**
 * What hides the hero (for the checks, not the game): the meshes that the lines from the camera
 * to the hero's feet, chest and head pass through, leaving out the hero (and the mount and the
 * buddy) and what thins out on screen there.
 */
export function cameraBlockers(scene: Object3D, camera: Camera, feet: Vector3): Blocker[] {
  const out: Blocker[] = [];
  camera.getWorldPosition(from);
  ray.camera = camera;
  for (const [line, up] of [
    ['feet', 0.3],
    ['chest', 1.0],
    ['head', 1.6],
  ] as const) {
    to.copy(feet).setY(feet.y + up);
    const d = dir.subVectors(to, from).length();
    if (d < 0.05) continue;
    dir.divideScalar(d);
    ray.set(from, dir);
    ray.near = 0.1;
    ray.far = d - 0.2;
    for (const hit of ray.intersectObject(scene, true)) {
      const o = hit.object as Object3D & { isMesh?: boolean; material?: Material | Material[] };
      if (!o.isMesh || !o.material) continue;
      if (!shown(o, camera) || partOfHero(o)) continue;
      const at = hit.distance / d;
      if (!solid(o.material, at)) continue;
      out.push({ name: named(o), at: Math.round(at * 100) / 100, line });
      break;
    }
  }
  return out;
}
