import { forwardRef, useEffect, useImperativeHandle, useMemo } from 'react';
import { Group, Mesh, type BufferGeometry } from 'three';

import type { RGB } from '@/components/jungle/plantShapes';
import {
  handToolGeometry,
  heroParts,
  heroRig,
  rifleGeometry,
  type HeroParts,
} from '@/components/worldLook/heroModel';
import { createOutfit, type Outfit } from '@/game/outfit';

import { driveHero, type HeroHandle } from './heroDrive';
import { heroMaterial } from './heroMaterial';

/**
 * The explorer: round and detailed, in the chosen hat, backpack and jacket, with the sleep-dart
 * rifle (darts only) slung on the back. Its parent moves it; the game loop poses it through
 * `driveHero` (heroDrive.ts) on the handle kept in the group's userData.hero.
 */

let rifle: BufferGeometry | null = null;
let axe: BufferGeometry | null = null;
let pickaxe: BufferGeometry | null = null;

const hex = (s: string): RGB => {
  const n = parseInt(s.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const REST = { dt: 1, time: 0, moving: false, running: false, riding: false, aim: 0, crouch: 0 };

export const Hero = forwardRef<Group, { outfit?: Outfit; name?: string }>(function Hero(
  { outfit = createOutfit(), name },
  ref,
) {
  const group = useMemo(() => new Group(), []);
  useImperativeHandle(ref, () => group, [group]);
  const { hat, pack, kind, jacket } = outfit;
  const parts = useMemo<HeroParts>(
    () => heroParts({ hat, pack, kind, jacket: hex(jacket) }, 'none', false),
    [hat, pack, kind, jacket],
  );
  useEffect(() => {
    const g = group;
    const mat = heroMaterial();
    const rig = heroRig(parts, mat);
    rifle ??= rifleGeometry();
    const gun = new Mesh(rifle, mat);
    gun.name = 'rifle';
    rig.hips.add(gun);
    rig.root.traverse((o) => {
      if (o instanceof Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    axe ??= handToolGeometry('axe');
    pickaxe ??= handToolGeometry('pickaxe');
    const axeMesh = new Mesh(axe, mat);
    const pickMesh = new Mesh(pickaxe, mat);
    for (const t of [axeMesh, pickMesh]) {
      t.visible = false;
      t.castShadow = true;
      rig.armR.add(t);
    }
    const handle: HeroHandle = {
      rig,
      rifle: gun,
      axe: axeMesh,
      pickaxe: pickMesh,
      phase: 0,
      run: 0,
      aim: 0,
    };
    driveHero(handle, REST);
    g.add(rig.root);
    g.userData.hero = handle;
    return () => {
      g.remove(rig.root);
      delete g.userData.hero;
      parts.dispose();
    };
  }, [parts, group]);
  useEffect(() => {
    group.name = name ?? '';
  }, [group, name]);
  return <primitive object={group} />;
});
