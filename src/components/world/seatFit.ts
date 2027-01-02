import { Vector3 } from 'three';

import type { CreatureAsset } from '@/components/jungle/creatures/creatureAsset';

/**
 * Where a rider sits on a body, found on its real baked skin (in the body's own units, resting):
 * the joint the saddle goes over, the top of the back above it (from that joint), and how wide
 * the back is a little under its top, where the rider's legs go round it.
 */
export interface SeatFit {
  joint: number;
  /** From the joint to the top of the back, resting. */
  offset: Vector3;
  /** Half the back's width under the saddle. */
  halfWidth: number;
}

const fits = new WeakMap<CreatureAsset, SeatFit>();
const TRUNK = ['pelvis', 'spine', 'chest'];

/**
 * The joint a rider sits over: the spine's, a little behind the shoulders on a long neck (its
 * front legs stand under the base of the neck, the rider on the back behind them).
 */
function seatJoint(asset: CreatureAsset): number {
  const joints = asset.desc.joints;
  const spine = joints.findIndex((j) => j.name === 'spine');
  return spine >= 0 ? spine : Math.min(1, joints.length - 1);
}

export function seatFit(asset: CreatureAsset): SeatFit {
  const known = fits.get(asset);
  if (known) return known;
  const joint = seatJoint(asset);
  const at = asset.desc.joints[joint]?.at ?? [0, 0, 0];
  const [jx, jy, jz] = at;
  const pos = asset.near.getAttribute('position');
  // Only the trunk's skin (not the wings, the legs or the neck beside it): what the pelvis, the
  // spine and the chest carry most.
  const trunk = new Set(
    asset.desc.joints.flatMap((j, i) => (TRUNK.includes(j.name) || i === joint ? [i] : [])),
  );
  const wing = asset.near.hasAttribute('aWingSkin') ? asset.near.getAttribute('aWingSkin') : null;
  const bones = asset.near.getAttribute('skinIndex');
  const weights = asset.near.getAttribute('skinWeight');
  const onTrunk = (i: number) => {
    // (a wing's skin hangs from the chest too)
    if (wing && wing.getX(i) > 0.3) return false;
    let best = 0;
    let bone = -1;
    for (let k = 0; k < 4; k++) {
      const w = weights.getComponent(i, k);
      if (w > best) {
        best = w;
        bone = bones.getComponent(i, k);
      }
    }
    return trunk.has(bone);
  };
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const band = Math.max(0.02, (maxZ - minZ) * 0.04);
  // The top of the back over the joint, along its middle line.
  let top = -Infinity;
  let bottom = Infinity;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getZ(i) - jz) > band || !onTrunk(i)) continue;
    const y = pos.getY(i);
    if (y < bottom) bottom = y;
    if (Math.abs(pos.getX(i) - jx) < band && y > top) top = y;
  }
  if (!Number.isFinite(top)) top = jy + asset.desc.curvRef * 0.9;
  if (!Number.isFinite(bottom)) bottom = jy;
  // The back's width in its upper third, where the thighs lie.
  const under = top - (top - bottom) * 0.35;
  let half = 0;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getZ(i) - jz) > band || !onTrunk(i)) continue;
    if (pos.getY(i) < under) continue;
    half = Math.max(half, Math.abs(pos.getX(i) - jx));
  }
  const fit: SeatFit = {
    joint,
    offset: new Vector3(0, top - jy, 0),
    // (a round trunk: never much wider than it is deep)
    halfWidth: Math.min(half || asset.desc.curvRef, (top - bottom) * 0.75),
  };
  fits.set(asset, fit);
  return fit;
}
