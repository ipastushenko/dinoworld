import { Group, Mesh, Skeleton, SkinnedMesh, Vector3, type Bone, type Camera } from 'three';

import type { CreatureAsset } from './creatureAsset';
import { makeBones } from './creatureAsset';
import {
  eyeMaterial,
  ivoryMaterial,
  skinMaterial,
  type EyeLook,
  type Skin,
} from './creatureMaterial';
import { Rig, type Command, type Ground, type StepEvent } from './motion';
import { jointIndex, type Coloring } from './species';

const _body = new Vector3();

/** How far (in body lengths) the near body is shown; beyond it, the far one. */
const NEAR_LENGTHS = 4.5;
/** How far (in eye radii) an eye is still a few pixels big on a large screen. */
const EYE_SEEN = 500;

/**
 * One animal: the body (near and far meshes), the eyes and the ivory, all on one skeleton that
 * the motion engine moves. Three draws (body, eyes, ivory). The group stands where the animal
 * is, so the meshes' bounds stay right for culling.
 */
export class Creature {
  readonly group = new Group();
  readonly rig: Rig;
  readonly asset: CreatureAsset;
  private readonly near: SkinnedMesh;
  private readonly far: SkinnedMesh;
  private readonly ivory: SkinnedMesh;
  private readonly eyes: Mesh;
  private readonly skin: Skin;
  private readonly eyeLook: EyeLook;
  private readonly length: number;
  private readonly root: Bone;
  /** The root bone's resting height and the bounds' centre height, at rest. */
  private readonly restY: number;
  private readonly sphereY: number;
  coloring: number;
  /** Beyond this distance (m) the far body is shown; by default a few body lengths. */
  nearDistance = 0;
  /** In a crowd the eyes stay on this far (m): as long as an eye is still a few pixels big. */
  private readonly eyeDistance: number;
  /** While shaders are being built every part is shown, hidden ones too. */
  private warming = false;
  /** 0..1: the eyelids held shut (asleep), over the blinking. */
  closed = 0;

  constructor(
    asset: CreatureAsset,
    coloring: number,
    at: { x: number; z: number; heading: number },
    ground: Ground,
  ) {
    this.asset = asset;
    const d = asset.desc;
    this.coloring = coloring;
    const c = d.colorings[coloring] ?? d.colorings[0];
    this.skin = skinMaterial(d, c);
    this.eyeLook = eyeMaterial(c);
    const bones = makeBones(d);
    const root = bones[0];
    if (!root) throw new Error(`${d.id}: no bones`);
    // The root bone's resting place is relative to the group (which stands on the ground).
    root.position.set(d.joints[0]?.at[0] ?? 0, d.joints[0]?.at[1] ?? 0, d.joints[0]?.at[2] ?? 0);
    this.near = new SkinnedMesh(asset.near, this.skin.material);
    this.far = new SkinnedMesh(asset.far, this.skin.far);
    this.ivory = new SkinnedMesh(asset.ivory, ivoryMaterial());
    this.near.add(root);
    this.near.updateMatrixWorld(true);
    const skeleton = new Skeleton(bones);
    for (const m of [this.near, this.far, this.ivory]) {
      m.bind(skeleton, this.near.matrixWorld);
      // Bounds from the resting body with room to move (three would otherwise skin every
      // vertex on the CPU once to find them).
      const s = asset.near.boundingSphere;
      if (s) m.boundingSphere = s.clone();
      this.group.add(m);
    }
    // The skeleton (and the eyes on its head) hangs from the group, not from the near body: a
    // hidden near body would hide its children too, and the eyes would vanish far away. The
    // near body stands at the group's origin, so every bone stays where it was.
    this.group.add(root);
    this.root = root;
    this.restY = root.position.y;
    this.sphereY = asset.near.boundingSphere?.center.y ?? 0;
    this.eyes = new Mesh(asset.eyes, this.eyeLook.material);
    const head = bones.find((b) => b.name === 'head');
    head?.add(this.eyes);
    this.far.visible = false;
    this.eyeDistance = Math.max(0, ...d.eyes.map((e) => e.r)) * EYE_SEEN;
    const zs = d.joints.map((j) => j.at[2]);
    this.length = Math.max(...zs) - Math.min(...zs);
    this.rig = new Rig(d, bones, at.x, at.z, at.heading, ground);
    this.armJoints = d.gait.wings
      ? ['L', 'R'].flatMap((s) =>
          ['shoulder', 'elbow', 'wrist', 'fingerTip', 'hip'].map((n) => jointIndex(d, n + s)),
        )
      : [];
  }

  /** Shoulder, elbow, wrist, wing fingertip and hip (left, right) of a flier, for the folded wing. */
  private readonly armJoints: number[];

  setColoring(i: number): void {
    const c = this.asset.desc.colorings[i];
    if (!c) return;
    this.coloring = i;
    this.skin.set(c);
    this.eyeLook.set(c);
  }

  /** A colouring of one's own (the rare colours of the game: gold, white, black...). */
  paint(c: Coloring): void {
    this.skin.set(c);
    this.eyeLook.set(c);
  }

  /** The body and the ivory cast shadows (the eyes never do). */
  castShadows(on: boolean): void {
    for (const m of [this.near, this.far, this.ivory]) m.castShadow = on;
  }

  /** A flier's wings folded at once (as after a long while on the ground). */
  foldWings(): void {
    if (this.armJoints.length) this.skin.fold.value = 1;
  }

  /** For a crowd: the far body made much lighter (see coarseMesh). */
  useCoarseFar(): void {
    this.far.geometry = this.asset.coarse();
  }

  update(
    dt: number,
    cmd: Command,
    ground: Ground,
    camera: Camera,
    onStep?: (e: StepEvent) => void,
  ): void {
    this.rig.update(dt, cmd, ground, onStep);
    this.group.position.set(this.rig.bodyX, this.rig.groundY, this.rig.bodyZ);
    // A flier's body is lifted by its root bone, far above the group on the ground: the
    // bounds go up with it, or the camera would not draw it against the sky.
    const lift = this.root.position.y - this.restY;
    for (const m of [this.near, this.far, this.ivory]) {
      if (m.boundingSphere) m.boundingSphere.center.y = this.sphereY + lift;
    }
    _body.copy(this.group.position).y += lift;
    if (this.armJoints.length) {
      // On the ground the wing lies folded; in the air it is spread.
      const want = cmd.air ? 0 : 1;
      const f = this.skin.fold;
      // Spread at once on take-off; folded slowly after landing, while it settles.
      f.value += (want - f.value) * Math.min(1, dt * (want > f.value ? 2 : 6));
      this.armJoints.forEach((j, k) => {
        const a = this.skin.arms[k];
        if (a) this.rig.jointWorld(j, a).sub(this.group.position);
      });
    }
    const dist = camera.position.distanceTo(_body);
    const far = dist > (this.nearDistance || this.length * NEAR_LENGTHS);
    this.near.visible = !far || this.warming;
    this.far.visible = far || this.warming;
    // Where the near distance is set (a park of many), far away the teeth and claws are left
    // out: too small to see. The eyes stay on much farther, while they can still be seen.
    if (this.nearDistance) {
      this.eyes.visible = dist <= Math.max(this.nearDistance, this.eyeDistance) || this.warming;
      // Beyond the near body the eyes are a few pixels: the light ones then.
      this.eyes.geometry = far ? this.asset.eyesFar() : this.asset.eyes;
      this.ivory.visible = !far || this.warming;
    }
    const u = this.eyeLook.uniforms;
    u.uLookAt.value.set(this.rig.eyeLook.yaw, this.rig.eyeLook.pitch);
    u.uLid.value.set(Math.max(this.rig.blink, this.closed), 0);
  }

  /** Show every part (near and far bodies, eyes, ivory) so that compiling builds them all. */
  warmup(on: boolean): void {
    this.warming = on;
    if (on) for (const m of [this.near, this.far, this.ivory, this.eyes]) m.visible = true;
  }

  dispose(): void {
    this.skin.material.dispose();
    this.skin.far.dispose();
    this.eyeLook.material.dispose();
    this.near.skeleton.dispose();
  }
}
