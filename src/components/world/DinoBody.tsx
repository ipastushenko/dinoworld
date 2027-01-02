import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Group, Vector3, type Camera } from 'three';

import { Creature } from '@/components/jungle/creatures/creature';
import type { CreatureAsset } from '@/components/jungle/creatures/creatureAsset';
import { syncCreatureLight } from '@/components/jungle/creatures/creatureMaterial';
import { idleCommand, type Command } from '@/components/jungle/creatures/motion';
import { swimBeat } from '@/components/jungle/creatures/swim';
import type { SeatPose } from '@/components/three/mountSeat';
import type { DinoColor, Species } from '@/game/types';
import { BODY_SIZE } from '@/game/world3d/bodySize';
import { debugApi } from '@/hooks/debugApi';

import { bodyScale, dinoAssets, loadDinoAssets, type DinoMotion } from './dinoAssets';
import { dinoPaint } from './dinoHerd';
import { ensureHybrid, useHybridAsset } from './hybridAssets';
import { seatFit, type SeatFit } from './seatFit';

const flat = () => 0;
const _look = new Vector3();
const _off = new Vector3();

interface Live {
  species: Species;
  c: Creature | null;
  cmd: Command;
  scale: number;
  /** Where a rider sits on this body (made with it, for a mount). */
  fit: SeatFit | null;
  /** Drawn in a lab hybrid's own body. */
  hybrid: boolean;
}

/** How many lab hybrids are drawn in their own bodies now (for the lab's e2e). */
let hybridsShown = 0;
debugApi.hybridsShown = () => hybridsShown;

/** Makes the body once its file is there (all of them load when the world opens). */
function makeBody(
  live: Live,
  group: Group,
  species: Species,
  color: DinoColor,
  baby: boolean,
  paint: number,
  fit: number | undefined,
  shadows: boolean,
  grow: number,
  hybrid: CreatureAsset | undefined,
  saddled: boolean,
): void {
  if (live.c) return;
  const young = baby ? dinoAssets.young.get(species) : undefined;
  const asset = young ?? hybrid ?? dinoAssets.bodies.get(species);
  if (!asset) return;
  live.hybrid = !young && asset === hybrid;
  if (live.hybrid) hybridsShown++;
  const c = new Creature(asset, paint, { x: 0, z: 0, heading: 0 }, flat);
  const rare = dinoPaint(asset.desc.colorings[paint] ?? asset.desc.colorings[0], color);
  if (rare) c.paint(rare);
  c.castShadows(shadows);
  live.species = species;
  live.scale = bodyScale(species, baby, fit) * grow;
  group.scale.setScalar(live.scale);
  live.fit = saddled ? seatFit(asset) : null;
  group.add(c.group);
  live.c = c;
}

/** Moves the legs in place (the parent moves the group over the land). */
function stepBody(live: Live, motion: DinoMotion, camera: Camera, time: number, dt: number) {
  const c = live.c;
  if (!c) return;
  const rig = c.rig;
  const cmd = live.cmd;
  const d = c.asset.desc;
  rig.x = 0;
  rig.z = 0;
  rig.heading = 0;
  cmd.speed = motion.mode === 'walk' ? motion.speed / live.scale : 0;
  cmd.turn = 0;
  cmd.look = null;
  cmd.jaw = 0;
  cmd.crouch = 0;
  cmd.brow = 0;
  cmd.air = null;
  cmd.bend = 0;
  const sleeping = motion.mode === 'sleep';
  c.closed += ((sleeping ? 1 : 0) - c.closed) * Math.min(1, dt * 3);
  const size = BODY_SIZE[live.species];
  if (sleeping) {
    cmd.crouch = 1;
    cmd.look = _look.set(0, -1, size.length);
  } else if (motion.mode === 'eat') {
    cmd.look = _look.set(0, 0, size.length * 0.45);
    cmd.jaw = 0.25 + 0.25 * Math.sin(time * 5);
  } else if (motion.mode === 'cheer') {
    cmd.jaw = 0.6;
    cmd.brow = 1;
    cmd.crouch = 0.5 + 0.5 * Math.sin(time * 6);
  } else if (motion.mode === 'fly') {
    cmd.air = {
      x: 0,
      z: 0,
      y: motion.airY ?? size.height * 0.8,
      yaw: 0,
      pitch: 0,
      roll: 0,
      flap: time * 6,
      amp: 0.6,
    };
  } else if (motion.mode === 'swim') {
    cmd.air = {
      x: 0,
      z: 0,
      y: -d.thickRef * 0.3,
      yaw: 0,
      pitch: 0,
      roll: 0,
      flap: time * swimBeat(d),
      amp: 0.6,
    };
  }
  c.update(dt, cmd, flat, camera);
}

/**
 * Where a rider sits, in the parent's space: on the top of the back over the spine, found on
 * the body's own skin, turned as the back is this frame.
 */
function seatOf(live: Live, out: SeatPose): void {
  const c = live.c;
  const fit = live.fit;
  if (!c || !fit) return;
  c.rig.jointTurn(fit.joint, out.turn);
  c.rig.jointWorld(fit.joint, out.at);
  out.at.add(_off.copy(fit.offset).applyQuaternion(out.turn)).multiplyScalar(live.scale);
  out.width = fit.halfWidth * live.scale;
}

/**
 * A dinosaur in its new body drawn inside a group its parent places (the farm's pens, the
 * buddy, the mount, the celebration, a camp's captive): its legs step in place as fast as
 * the parent moves it, and it sleeps, eats, cheers, flies or swims as told.
 */
export function DinoBody({
  species,
  color,
  baby = false,
  paint = 0,
  fit,
  motion,
  shadows = true,
  grow = 1,
  seat,
  parts,
}: {
  species: Species;
  color: DinoColor;
  baby?: boolean;
  /** The colouring by place (0 jungle, 1 dry, 2 rocks, 3 pines, 4 snow). */
  paint?: number;
  /** The longest the body may be (a pen): bigger ones are drawn smaller. */
  fit?: number | undefined;
  motion: { current: DinoMotion };
  shadows?: boolean;
  /** Drawn this much bigger (a ridden one, so the explorer fits on its back). */
  grow?: number;
  /** Filled every frame with where a rider sits (the parent's space); y < 0 until it is made. */
  seat?: { current: SeatPose };
  /** A lab hybrid: the species whose head it has (its body is `species`). */
  parts?: Species | undefined;
}) {
  const hybrid = useHybridAsset(species, parts);
  const group = useMemo(() => new Group(), []);
  const live = useRef<Live>({
    species,
    c: null,
    cmd: idleCommand(),
    scale: 1,
    fit: null,
    hybrid: false,
  });
  useEffect(() => {
    void loadDinoAssets();
    if (parts) ensureHybrid(species, parts);
    const l = live.current;
    return () => {
      l.c?.group.removeFromParent();
      l.c?.dispose();
      l.c = null;
      if (l.hybrid) hybridsShown--;
      l.hybrid = false;
    };
  }, [species, color, baby, paint, fit, shadows, grow, parts, hybrid]);
  useFrame(({ camera, clock }, dt) => {
    makeBody(live.current, group, species, color, baby, paint, fit, shadows, grow, hybrid, !!seat);
    syncCreatureLight();
    stepBody(live.current, motion.current, camera, clock.elapsedTime, Math.min(dt, 0.1));
    if (seat) seatOf(live.current, seat.current);
  });
  return <primitive object={group} />;
}
