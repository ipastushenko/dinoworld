/**
 * The valley and the museum are two scenes, and at the front door each shows the other: the
 * round hall at the end of the valley's vestibule, the sunny valley through the museum's way
 * out. Each is a snapshot taken all round one spot (a cube) and drawn on the doorway as if
 * the place went on behind it (the rays meet a ball round the place, so the picture shifts
 * as the eye moves). `museumPass` carries the snapshots and the cameras between the scenes.
 */
import {
  CubeCamera,
  CubeTexture,
  DataTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
  WebGLCubeRenderTarget,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';

import type { MuseumSite } from '@/game/world3d/landmarks';

import type { Walker } from './museumWalk';

/** A cube snapshot's pixels (half floats, linear light), one array a face. */
export interface CubeShot {
  size: number;
  faces: Uint16Array[];
  /** Counts up with every new snapshot. */
  version: number;
  /** Where it was taken, and the ball the place is drawn on (in its own scene). */
  eye: [number, number, number];
  centre: [number, number, number];
  radius: number;
}

/** A camera's spot and where it looks. */
export interface CamPose {
  pos: Vector3;
  at: Vector3;
}

/** What goes between the valley and the museum (the two canvases). */
export const museumPass = {
  /** The museum's site in the valley and the ground's height there (set by the valley). */
  front: null as { site: MuseumSite; ground: number } | null,
  /** The round hall seen from inside its way out (taken once the museum is built). */
  rotunda: null as CubeShot | null,
  /** The valley seen from the front door (taken when the hero comes near). */
  valley: null as CubeShot | null,
  /** Going in: where the hero and the camera are, in the round hall's frame. */
  entry: null as { walker: Walker; cam: CamPose } | null,
  /** Coming out: the camera's spot in the valley, for its first frame. */
  back: null as CamPose | null,
};

let shots = 0;

/**
 * Takes a cube snapshot one face per call (`step` returns true when the last face is done and
 * its pixels are on their way), so a busy scene never drops a frame for it.
 */
export class CubeShooter {
  readonly camera: CubeCamera;
  readonly target: WebGLCubeRenderTarget;
  /** Nothing to draw until `restart` puts the camera somewhere. */
  private face = 6;
  private busy = false;

  constructor(
    readonly size: number,
    near = 0.2,
    far = 800,
  ) {
    this.target = new WebGLCubeRenderTarget(size, { type: HalfFloatType });
    this.camera = new CubeCamera(near, far, this.target);
  }

  /** Starts again from the first face (the spot is the camera's position). */
  restart(at: Vector3) {
    this.camera.position.copy(at);
    this.face = 0;
  }

  get done() {
    return this.face >= 6;
  }

  /** Draws the next face (with `hide` out of the picture); true when all six are drawn. */
  step(gl: WebGLRenderer, scene: Scene, hide: readonly (Object3D | null)[] = []): boolean {
    if (this.face >= 6 || this.busy) return this.face >= 6;
    const cc = this.camera;
    if (cc.coordinateSystem !== gl.coordinateSystem) {
      cc.coordinateSystem = gl.coordinateSystem;
      cc.updateCoordinateSystem();
    }
    cc.updateMatrixWorld(true);
    const cam = cc.children[this.face] as PerspectiveCamera;
    const shown = hide.map((o) => o?.visible ?? false);
    for (const o of hide) if (o) o.visible = false;
    const before = gl.getRenderTarget();
    const shadows = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(this.target, this.face);
    gl.clear();
    gl.render(scene, cam);
    gl.setRenderTarget(before);
    gl.shadowMap.autoUpdate = shadows;
    hide.forEach((o, i) => {
      if (o) o.visible = shown[i] ?? false;
    });
    this.face++;
    return this.face >= 6;
  }

  /** Reads the six faces back (without stopping the GPU); null where it cannot. */
  async read(
    gl: WebGLRenderer,
    ball: Pick<CubeShot, 'centre' | 'radius'>,
  ): Promise<CubeShot | null> {
    this.busy = true;
    const n = this.size;
    try {
      const faces: Uint16Array[] = [];
      for (let f = 0; f < 6; f++) {
        const buf = new Uint16Array(n * n * 4);
        await gl.readRenderTargetPixelsAsync(this.target, 0, 0, n, n, buf, f);
        faces.push(buf);
      }
      const p = this.camera.position;
      return { size: n, faces, version: ++shots, eye: [p.x, p.y, p.z], ...ball };
    } catch {
      return null;
    } finally {
      this.busy = false;
    }
  }

  dispose() {
    this.target.dispose();
  }
}

/** A snapshot as a texture of the scene that shows it. */
export function cubeTexture(shot: CubeShot): CubeTexture {
  const faces = shot.faces.map((f) => {
    const t = new DataTexture(f, shot.size, shot.size, RGBAFormat, HalfFloatType);
    t.needsUpdate = true;
    return t;
  });
  const cube = new CubeTexture(faces as unknown as HTMLImageElement[]);
  cube.type = HalfFloatType;
  cube.format = RGBAFormat;
  cube.magFilter = LinearFilter;
  cube.minFilter = LinearFilter;
  cube.generateMipmaps = false;
  cube.needsUpdate = true;
  return cube;
}

/**
 * The doorway showing a snapshot: `uToShot` takes this scene's points into the snapshot's
 * frame, `uEye` is where it was taken, and the ray meets the ball `uCentre`, `uRadius`.
 */
export function snapshotMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uCube: { value: null },
      uToShot: { value: new Matrix4() },
      uEye: { value: new Vector3() },
      uCentre: { value: new Vector3() },
      uRadius: { value: 20 },
      uShade: { value: new Vector3(0.2, 0.15, 0.1) },
      uHave: { value: 0 },
    },
    vertexShader: /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: /* glsl */ `
uniform samplerCube uCube;
uniform mat4 uToShot;
uniform vec3 uEye;
uniform vec3 uCentre;
uniform float uRadius;
uniform vec3 uShade;
uniform float uHave;
varying vec3 vWorld;
void main() {
  vec3 p = (uToShot * vec4(vWorld, 1.0)).xyz;
  vec3 e = (uToShot * vec4(cameraPosition, 1.0)).xyz;
  vec3 d = normalize(p - e);
  vec3 o = p - uCentre;
  float b = dot(o, d);
  float c = dot(o, o) - uRadius * uRadius;
  float t = -b + sqrt(max(b * b - c, 0.0));
  vec3 dir = p + d * t - uEye;
  vec3 col = uHave > 0.5 ? textureCube(uCube, dir).rgb : uShade;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

/** A 4×4 matrix from rows (as museumFront.ts gives them). */
export const matrixOf = (rows: readonly number[], out = new Matrix4()) =>
  out.set(...(rows as Parameters<Matrix4['set']>));

/** Puts a snapshot (and where it was taken) onto a doorway's material. */
export function showShot(mat: ShaderMaterial, shot: CubeShot | null, old: CubeTexture | null) {
  old?.dispose();
  const u = mat.uniforms;
  if (!shot) {
    if (u.uHave) u.uHave.value = 0;
    return null;
  }
  const cube = cubeTexture(shot);
  if (u.uCube) u.uCube.value = cube;
  if (u.uHave) u.uHave.value = 1;
  (u.uEye?.value as Vector3 | undefined)?.set(...shot.eye);
  (u.uCentre?.value as Vector3 | undefined)?.set(...shot.centre);
  if (u.uRadius) u.uRadius.value = shot.radius;
  return cube;
}
