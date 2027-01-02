import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Sprite,
  SpriteMaterial,
  WebGLRenderTarget,
  type BufferGeometry,
  type Material,
  type Scene,
  type WebGLRenderer,
} from 'three';

import { Creature } from '@/components/jungle/creatures/creature';
import { loadCreature } from '@/components/jungle/creatures/creatureAsset';
import { syncCreatureLight } from '@/components/jungle/creatures/creatureMaterial';
import { idleCommand } from '@/components/jungle/creatures/motion';
import { state } from '@/components/jungle/jungleState';
import { plantMaterial } from '@/components/jungle/plantMaterial';

import type { SoundScape } from '../biomes/sound';
import type { BiomeId } from '../biomes/world';

import { puffTexture, smooth, V } from './build';
import {
  heroParts,
  heroRig,
  HIP_Y,
  poseHero,
  saddleBuilder,
  seated,
  stride,
  type HeroRig,
} from './heroModel';
import {
  archGeometry,
  ARCH_STEP,
  signColor,
  veilGeometry,
  veilMaterial,
  type ArchStone,
} from './portalShapes';
import { show } from './show';
import { whooshSound } from './sounds';
import { PORTAL_END } from './things';

/**
 * Two portal arches of the ancient people on a glade, apart. "Through the portal!": the first
 * arch wakes (its signs light one after another, the shimmering veil opens, the far arch's
 * place shows through it); the explorer and the buddy walk in, a flash, and they step out of
 * the other arch; then an explorer riding a young long-neck comes back the other way. Each
 * veil shows a picture of the place in front of the other arch, taken once.
 */

/** The two arches: their spots on the glade (both face +z, towards the camera). */
const ARCH_A = V(-12, 0, 0);
const ARCH_B = V(12, 0, 0);
/** The walk: from here to the arch (its depth along z). */
const WALK_FROM = 10;
const BUDDY_SCALE = 0.22;
const MOUNT_SCALE = 0.5;
const SEAT_UP = 0.62;

/** The moments of the show, seconds. */
const PORTAL_AT = {
  wakeA: [0, 2] as const,
  wakeB: [0.8, 2.2] as const,
  walkIn: [2.2, 5] as const,
  flashA: 5,
  outB: [5.25, 8] as const,
  rideIn: [8.2, 11] as const,
  flashB: 11,
  outA: [11.25, PORTAL_END] as const,
};

const STONE: Partial<Record<BiomeId, ArchStone>> = {
  forest: { stone: [0.6, 0.58, 0.52], moss: [0.3, 0.5, 0.2] },
  meadow: { stone: [0.66, 0.62, 0.56], moss: [0.4, 0.56, 0.26] },
  desert: { stone: [0.82, 0.62, 0.42], moss: null },
  rocks: { stone: [0.56, 0.56, 0.58], moss: null },
  snow: { stone: [0.62, 0.64, 0.7], moss: null },
};
const STONE_DEFAULT: ArchStone = { stone: [0.6, 0.58, 0.52], moss: [0.3, 0.5, 0.2] };

interface Arch {
  root: Group;
  signs: MeshBasicMaterial;
  veil: ReturnType<typeof veilMaterial>;
  veilMesh: Mesh;
  flash: Sprite;
  shot: WebGLRenderTarget;
}

interface Made {
  root: Group;
  a: Arch;
  b: Arch;
  walker: HeroRig;
  rider: HeroRig;
  saddle: Mesh;
  buddyHolder: Group;
  mountHolder: Group;
  dispose: () => void;
}

function make(biome: BiomeId): Made {
  const root = new Group();
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const stone = plantMaterial({
    key: 'look-portal-stone',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  });
  stone.look.value.set(5000, 1, 0, 1);
  mats.push(stone.material);
  const look = STONE[biome] ?? STONE_DEFAULT;
  const white = puffTexture(false);
  const veilGeo = veilGeometry();
  geos.push(veilGeo);

  const arch = (at: typeof ARCH_A, seed: number): Arch => {
    const g = new Group();
    g.position.copy(at);
    const { stone: s, signs } = archGeometry(look, seed);
    geos.push(s, signs);
    g.add(new Mesh(s, stone.material));
    const signMat = new MeshBasicMaterial({ color: new Color(0.22, 0.2, 0.18), toneMapped: false });
    mats.push(signMat);
    g.add(new Mesh(signs, signMat));
    const veil = veilMaterial();
    mats.push(veil);
    const veilMesh = new Mesh(veilGeo, veil);
    veilMesh.renderOrder = 2;
    g.add(veilMesh);
    const fm = new SpriteMaterial({
      map: white,
      color: new Color(0.85, 0.95, 1),
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
      opacity: 0,
    });
    mats.push(fm);
    const flash = new Sprite(fm);
    flash.position.set(0, 2.4, 0.4);
    g.add(flash);
    const shot = new WebGLRenderTarget(384, 384);
    veil.uniforms.uMap.value = shot.texture;
    root.add(g);
    return { root: g, signs: signMat, veil, veilMesh, flash, shot };
  };
  const a = arch(ARCH_A, 1);
  const b = arch(ARCH_B, 2);

  const parts = [
    heroParts({ hat: 'safari', pack: 'dino', kind: 'girl', jacket: [0.85, 0.64, 0.26] }, 'none'),
    heroParts({ hat: 'cap', pack: 'rocket', kind: 'boy', jacket: [0.36, 0.56, 0.8] }, 'none'),
  ];
  const [wp, rp] = parts as [(typeof parts)[0], (typeof parts)[0]];
  const walker = heroRig(wp, stone.material);
  const rider = heroRig(rp, stone.material);
  root.add(walker.root, rider.root);
  const sad = saddleBuilder();
  const saddleGeo = sad.geometry(true);
  geos.push(saddleGeo);
  const saddle = new Mesh(saddleGeo, stone.material);
  root.add(saddle);
  const buddyHolder = new Group();
  buddyHolder.scale.setScalar(BUDDY_SCALE);
  const mountHolder = new Group();
  mountHolder.scale.setScalar(MOUNT_SCALE);
  root.add(buddyHolder, mountHolder);
  return {
    root,
    a,
    b,
    walker,
    rider,
    saddle,
    buddyHolder,
    mountHolder,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const p of parts) p.dispose();
      white.dispose();
      a.shot.dispose();
      b.shot.dispose();
    },
  };
}

interface Live {
  buddy: Creature | null;
  mount: Creature | null;
  eye: PerspectiveCamera;
  shotCam: PerspectiveCamera;
  shots: number;
  frames: number;
  /** The time of day the pictures were taken in, and the frame to take them again. */
  shotTime: string;
  shotAt: number;
  walkPhase: number;
  gone: boolean;
}

const _tint = new Color();
const span = (t: number, [a, b]: readonly [number, number]) => smooth(a, b, t);
const inside = (t: number, [a, b]: readonly [number, number]) => t >= a && t <= b;

/** Where one walks, along z in front of an arch (0 = in the opening). */
function walkZ(t: number, [a, b]: readonly [number, number], into: boolean): number {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return into ? WALK_FROM * (1 - u) : ARCH_STEP * 0.2 + WALK_FROM * u;
}

function pose(
  made: Made,
  live: Live,
  t: number,
  now: number,
  step: number,
  camera: PerspectiveCamera,
) {
  const night = state.time === 'night' ? 1 : state.time === 'sunset' ? 0.6 : 0;
  const flashOf = (at: number) => Math.max(0, 1 - Math.abs(t - at) / 0.35);
  for (const [arch, wake, flashAt] of [
    [made.a, span(t, PORTAL_AT.wakeA), [PORTAL_AT.flashA, PORTAL_AT.outA[0] - 0.05]],
    [made.b, span(t, PORTAL_AT.wakeB), [PORTAL_AT.outB[0] - 0.05, PORTAL_AT.flashB]],
  ] as const) {
    signColor(arch.signs.color, wake * (0.85 + 0.15 * Math.sin(now * 2.2)), night);
    const f = Math.max(...flashAt.map(flashOf));
    const u = arch.veil.uniforms;
    u.uWake.value = wake;
    u.uShow.value = smooth(0.4, 1, wake);
    u.uTime.value = now;
    u.uFlash.value = f;
    u.uTint.value.copy(_tint.setRGB(0.45, 0.75, 1).multiplyScalar(0.8 + 0.4 * night));
    arch.flash.material.opacity = f;
    arch.flash.scale.setScalar(2 + 7 * f);
  }

  // The explorer and the buddy: walk into the first arch, come out of the other.
  const into = t < PORTAL_AT.flashA;
  const out = inside(t, PORTAL_AT.outB) || t > PORTAL_AT.outB[1];
  const shown = t >= PORTAL_AT.walkIn[0] && (into || out);
  const wz = into ? walkZ(t, PORTAL_AT.walkIn, true) : walkZ(t, PORTAL_AT.outB, false);
  const base = into ? ARCH_A : ARCH_B;
  const walking = into ? inside(t, PORTAL_AT.walkIn) : inside(t, PORTAL_AT.outB);
  const w = made.walker.root;
  w.visible = shown;
  w.position.set(base.x - 0.6, 0, base.z + wz);
  w.rotation.y = into ? Math.PI : 0;
  if (walking) live.walkPhase += step * 2.3 * Math.PI * 2 * 0.5;
  poseHero(made.walker, walking ? stride(live.walkPhase, 0) : {});
  syncCreatureLight();
  const buddy = live.buddy;
  if (buddy) {
    const h = made.buddyHolder;
    h.visible = shown;
    h.position.set(base.x + 0.9, 0, base.z + wz + (into ? 1.2 : -1.2));
    h.rotation.y = into ? Math.PI : 0;
    const cmd = idleCommand();
    cmd.speed = walking ? 3.3 / BUDDY_SCALE : 0;
    h.updateMatrixWorld();
    live.eye.position.copy(camera.position);
    h.worldToLocal(live.eye.position);
    buddy.rig.rebase();
    buddy.update(step, cmd, () => 0, live.eye);
  }

  // The rider on the long-neck: into the far arch, out of the first.
  const mount = live.mount;
  const rIn = t < PORTAL_AT.flashB;
  const rShown = t >= PORTAL_AT.rideIn[0] && (rIn || t >= PORTAL_AT.outA[0]);
  const rz = rIn ? walkZ(t, PORTAL_AT.rideIn, true) + 1.5 : walkZ(t, PORTAL_AT.outA, false) - 1.5;
  const rBase = rIn ? ARCH_B : ARCH_A;
  const riding = rIn ? inside(t, PORTAL_AT.rideIn) : inside(t, PORTAL_AT.outA);
  made.rider.root.visible = rShown && mount !== null;
  made.saddle.visible = made.rider.root.visible;
  if (mount) {
    const h = made.mountHolder;
    h.visible = rShown;
    h.position.set(rBase.x, 0, rBase.z + rz);
    h.rotation.y = rIn ? Math.PI : 0;
    const cmd = idleCommand();
    cmd.speed = riding ? 3.6 / MOUNT_SCALE : 0;
    h.updateMatrixWorld();
    live.eye.position.copy(camera.position);
    h.worldToLocal(live.eye.position);
    mount.rig.rebase();
    mount.update(step, cmd, () => 0, live.eye);
    const spine = mount.asset.desc.joints.findIndex((j) => j.name === 'spine');
    const p = mount.rig.jointWorld(spine, V(0, 0, 0));
    const seat = V(p.x, p.y + SEAT_UP, p.z)
      .multiplyScalar(MOUNT_SCALE)
      .applyAxisAngle(V(0, 1, 0), h.rotation.y)
      .add(h.position);
    made.saddle.position.copy(seat);
    made.saddle.rotation.y = h.rotation.y;
    const r = made.rider.root;
    r.position.set(seat.x, seat.y - HIP_Y + 0.08, seat.z);
    r.rotation.y = h.rotation.y;
    poseHero(made.rider, seated(now * 4));
  }
}

/** Each veil's picture: the place in front of the other arch, as one comes out of it. */
function takeShots(
  made: Made,
  live: Live,
  gl: WebGLRenderer,
  scene: Scene,
  at: { x: number; y: number; z: number },
) {
  const cam = live.shotCam;
  made.a.veilMesh.visible = false;
  made.b.veilMesh.visible = false;
  const was = gl.getRenderTarget();
  for (const [arch, other] of [
    [made.a, ARCH_B],
    [made.b, ARCH_A],
  ] as const) {
    cam.position.set(at.x + other.x, at.y + 1.8, at.z + other.z + ARCH_STEP + 0.5);
    cam.lookAt(at.x + other.x, at.y + 1.6, at.z + other.z + 30);
    cam.updateMatrixWorld();
    gl.setRenderTarget(arch.shot);
    gl.render(scene, cam);
  }
  gl.setRenderTarget(was);
  made.a.veilMesh.visible = true;
  made.b.veilMesh.visible = true;
  live.shots++;
}

export function PortalShow({
  biome,
  at,
  sound,
}: {
  biome: BiomeId;
  at: { x: number; y: number; z: number };
  sound: SoundScape;
}) {
  const made = useMemo(() => make(biome), [biome]);
  const { gl, scene } = useThree();
  const ref = useRef<Live>({
    buddy: null,
    mount: null,
    eye: new PerspectiveCamera(),
    shotCam: new PerspectiveCamera(55, 1, 0.3, 900),
    shots: 0,
    frames: 0,
    shotTime: '',
    shotAt: 90,
    walkPhase: 0,
    gone: false,
  });
  useEffect(() => {
    const live = ref.current;
    live.gone = false;
    void Promise.all([loadCreature('trex-young'), loadCreature('diplodocus-young')]).then(
      ([t, d]) => {
        if (live.gone) return;
        const flat = () => 0;
        live.buddy = new Creature(t, 1, { x: 0, z: 0, heading: 0 }, flat);
        live.mount = new Creature(d, 0, { x: 0, z: 0, heading: 0 }, flat);
        made.buddyHolder.add(live.buddy.group);
        made.mountHolder.add(live.mount.group);
      },
    );
    return () => {
      live.gone = true;
      for (const c of [live.buddy, live.mount]) {
        c?.group.removeFromParent();
        c?.dispose();
      }
      made.dispose();
    };
  }, [made]);

  useFrame(({ clock, camera }, dt) => {
    const live = ref.current;
    const prev = show.t;
    if (show.playing) {
      show.t += Math.min(dt, 0.1);
      if (show.t >= PORTAL_END) {
        show.t = PORTAL_END;
        show.playing = false;
      }
    }
    const t = show.t;
    const crossed = (m: number) => prev < m && t >= m && show.playing;
    if (crossed(PORTAL_AT.flashA) || crossed(PORTAL_AT.flashB)) sound.play(whooshSound, 0.6);
    // Each veil's picture: the place in front of the other arch, looking out the way one comes
    // out of it. Taken once the land round has come, and again when the time of day changes
    // (a day picture in a night arch looks wrong), once the light has turned.
    live.frames++;
    if (state.time !== live.shotTime) {
      live.shotTime = state.time;
      live.shotAt = live.frames + 45;
    }
    if (state.ready && live.shotAt > 0 && live.frames >= live.shotAt) {
      live.shotAt = 0;
      takeShots(made, live, gl, scene, at);
    }
    pose(made, live, t, clock.elapsedTime, Math.min(dt, 0.1), camera as PerspectiveCamera);
  });
  return <primitive object={made.root} position={[at.x, at.y, at.z]} />;
}
