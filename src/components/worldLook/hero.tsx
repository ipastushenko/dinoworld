import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  Group,
  Mesh,
  PerspectiveCamera,
  type BufferGeometry,
  type Camera,
  type Material,
} from 'three';

import { Creature } from '@/components/jungle/creatures/creature';
import { loadCreature } from '@/components/jungle/creatures/creatureAsset';
import { syncCreatureLight } from '@/components/jungle/creatures/creatureMaterial';
import { idleCommand } from '@/components/jungle/creatures/motion';
import { hash2 } from '@/components/jungle/noise';
import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { driveHero, type HeroHandle } from '@/components/three/heroDrive';
import { JACKETS, type HatId, type HeroKind, type PackId } from '@/game/outfit';

import type { SoundScape } from '../biomes/sound';
import type { BiomeId } from '../biomes/world';

import { ball, beam, block, faceted, lathe, mix, smooth, V } from './build';
import { makeCritters, poseCritter, type Critters } from './critters';
import {
  handToolGeometry,
  heroParts,
  heroRig,
  HIP_Y,
  poseHero,
  rifleGeometry,
  saddleBuilder,
  seated,
  stride,
  type HeroParts,
  type HeroPose,
  type HeroRig,
  type Tool,
} from './heroModel';
import { show } from './show';
import { chopSound, runSound, thudSound, whooshSound } from './sounds';
import { HERO_END } from './things';

/**
 * The explorer and friends, on a glade of the chosen place: six explorers in a row, each in
 * one of the shop's hats with the backpacks among them (boys and girls, every jacket colour);
 * one chops a log, one digs a hole; one walks a round with the buddy, a little T-rex; one rides
 * a young long-neck in a saddle; and the place's small animals run about. "Off we go!": the six
 * wave one by one, then all jump for joy, while the walker and the buddy break into a run.
 */

const PARADE: { hat: HatId; pack: PackId; kind: HeroKind }[] = [
  { hat: 'safari', pack: 'leather', kind: 'boy' },
  { hat: 'cap', pack: 'dino', kind: 'girl' },
  { hat: 'top', pack: 'rocket', kind: 'boy' },
  { hat: 'hood', pack: 'golden', kind: 'girl' },
  { hat: 'crown', pack: 'dino', kind: 'boy' },
  { hat: 'digger', pack: 'rocket', kind: 'girl' },
];
const PARADE_Z = -6.5;
const CHOP = V(-11, 0, 5);
const DIG = V(11, 0, 5);
/** The round the walker and the buddy go, and the rider's own round (apart: the long neck). */
const RING = V(-8, 0, 16);
/** Where the hunter stands: behind the six, side on to the camera. */
const AIM = V(-2.6, 0, -10.5);
const RIDE_RING = V(9, 0, 18);
const WALK_R = 5;
const RIDE_R = 7;
const BUDDY_SCALE = 0.22;
const MOUNT_SCALE = 0.5;
/** The saddle over the mount's spine joint (in the young long-neck's own metres). */
const SEAT_UP = 0.62;
const CRITTER_HOMES = [
  V(-4, 0, 2.5),
  V(4, 0, 2.5),
  V(-4, 0, 9.5),
  V(4.5, 0, 8.5),
  V(-16, 0, -5),
  V(16, 0, -5),
  V(-3, 0, 26),
  V(2, 0, 28),
];

const hex = (s: string): RGB => {
  const n = parseInt(s.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** Wave k starts, and when all jump. */
const WAVE_AT = (k: number) => 0.3 + k * 0.45;
const JUMP: [number, number] = [4.5, 5.3];

function chopBlock(b: Builder) {
  const wood: RGB = [0.5, 0.36, 0.22];
  const cut: RGB = [0.85, 0.72, 0.5];
  const at = CHOP.clone().add(V(0, 0, 1.05));
  lathe(
    b,
    at,
    [
      [0, 0.4],
      [0.45, 0.36],
      [0.46, 0.0001],
    ],
    12,
    (k) => (k > 0.9 ? cut : wood),
  );
  lathe(
    b,
    at.clone().setY(0.46),
    [
      [0, 0.16],
      [0.4, 0.16],
      [0.41, 0.0001],
    ],
    10,
    (k) => (k > 0.9 ? cut : mix(wood, [0.3, 0.2, 0.12], 0.3)),
  );
  // Split planks stacked beside, and a few chips on the ground.
  for (let k = 0; k < 6; k++) {
    const row = Math.floor(k / 3);
    block(
      b,
      CHOP.x - 1.3 + (k % 3) * 0.2,
      0.06 + row * 0.12,
      CHOP.z + 0.4,
      0.16,
      0.1,
      0.9,
      mix(cut, wood, 0.4),
    );
  }
  for (let k = 0; k < 10; k++) {
    const a = k * 2.3;
    block(
      b,
      at.x + Math.cos(a) * (0.6 + hash2(k, 1, 7)),
      0.01,
      at.z + Math.sin(a) * 0.7,
      0.08,
      0.02,
      0.05,
      cut,
      a,
    );
  }
}

function digHole(b: Builder, flat: Builder) {
  const earth: RGB = [0.4, 0.3, 0.2];
  const at = DIG.clone().add(V(0, 0, 1.2));
  // The hole: a dark ring sloping in, then its bottom.
  lathe(
    flat,
    at.clone().setY(0.03),
    [
      [0, 0.75],
      [-0.01, 0.6],
      [-0.02, 0.0001],
    ],
    16,
    (k) => mix(earth, [0.18, 0.13, 0.09], k),
  );
  // The heap of dug earth beside it, a bucket and a sieve.
  ball(
    b,
    DIG.clone().add(V(1.3, 0, 1.1)),
    0.6,
    0.35,
    0.5,
    mix(earth, [0.55, 0.42, 0.28], 0.3),
    12,
    { cap: 0.5 },
  );
  lathe(
    b,
    DIG.clone().add(V(-1.1, 0, 1.4)),
    [
      [0, 0.14],
      [0.3, 0.18],
      [0.31, 0.17],
    ],
    10,
    [0.3, 0.5, 0.75],
  );
  beam(
    b,
    DIG.clone().add(V(-1.27, 0.3, 1.4)),
    DIG.clone().add(V(-0.93, 0.3, 1.4)),
    0.01,
    [0.5, 0.5, 0.52],
  );
  lathe(
    b,
    DIG.clone().add(V(-1.0, 0.02, 0.4)),
    [
      [0, 0.3],
      [0.06, 0.3],
    ],
    14,
    [0.6, 0.45, 0.28],
  );
}

interface Hero {
  rig: HeroRig;
}

function makeHero(
  parts: HeroParts,
  mat: Material,
  at: { x: number; z: number; yaw: number },
): Hero {
  const rig = heroRig(parts, mat);
  rig.root.position.set(at.x, 0, at.z);
  rig.root.rotation.y = at.yaw;
  return { rig };
}

interface Made {
  root: Group;
  parade: Hero[];
  chopper: Hero;
  digger: Hero;
  walker: Hero;
  rider: Hero;
  aimer: HeroHandle;
  saddle: Mesh;
  clod: Mesh;
  buddyHolder: Group;
  mountHolder: Group;
  critters: Critters;
  dispose: () => void;
}

function make(biome: BiomeId): Made {
  const root = new Group();
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const parts: HeroParts[] = [];
  const solid = plantMaterial({
    key: 'look-hero-solid',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  });
  solid.look.value.set(5000, 1, 0, 1);
  mats.push(solid.material);
  const mat = solid.material;
  const add = (b: Builder, smoothShade = false) => {
    const g = smoothShade ? b.geometry(true) : faceted(b);
    geos.push(g);
    const m = new Mesh(g, mat);
    root.add(m);
    return m;
  };
  const look = (k: number, tool: Tool, over: Partial<(typeof PARADE)[number]> = {}) => {
    const p = { ...(PARADE[k % PARADE.length] ?? PARADE[0]), ...over };
    const hp = heroParts(
      {
        hat: p.hat ?? 'safari',
        pack: p.pack ?? 'leather',
        kind: p.kind ?? 'boy',
        jacket: hex(JACKETS[k % JACKETS.length] ?? '#d9a441'),
      },
      tool,
    );
    parts.push(hp);
    return hp;
  };

  // The six in a gentle arc, facing the way the camera comes.
  const parade = PARADE.map((_, k) => {
    const x = -6.25 + k * 2.5;
    const h = makeHero(look(k, 'none'), mat, {
      x,
      z: PARADE_Z + Math.abs(x) * 0.12,
      yaw: -x * 0.04,
    });
    root.add(h.rig.root);
    return h;
  });
  const chopper = makeHero(look(0, 'axe', { hat: 'safari', pack: 'leather' }), mat, {
    x: CHOP.x,
    z: CHOP.z,
    yaw: 0,
  });
  const digger = makeHero(look(5, 'shovel', { hat: 'digger', pack: 'leather' }), mat, {
    x: DIG.x,
    z: DIG.z,
    yaw: 0,
  });
  const walker = makeHero(look(2, 'none', { hat: 'safari', pack: 'dino', kind: 'girl' }), mat, {
    x: 0,
    z: 0,
    yaw: 0,
  });
  const rider = makeHero(look(3, 'none', { hat: 'cap', pack: 'rocket', kind: 'boy' }), mat, {
    x: 0,
    z: 0,
    yaw: 0,
  });
  root.add(chopper.rig.root, digger.rig.root, walker.rig.root, rider.rig.root);
  // The hunter: the sleep-dart rifle comes off the back into the hands to aim, and goes back.
  const aimParts = heroParts(
    { hat: 'cap', pack: 'leather', kind: 'girl', jacket: hex(JACKETS[4]) },
    'none',
    false,
  );
  parts.push(aimParts);
  const aimRig = heroRig(aimParts, mat);
  const rifleGeo = rifleGeometry();
  geos.push(rifleGeo);
  const rifle = new Mesh(rifleGeo, mat);
  aimRig.hips.add(rifle);
  aimRig.root.position.copy(AIM);
  aimRig.root.rotation.y = Math.PI / 2;
  root.add(aimRig.root);
  const toolGeos = [handToolGeometry('axe'), handToolGeometry('pickaxe')];
  geos.push(...toolGeos);
  const [axe, pickaxe] = toolGeos.map((g) => {
    const t = new Mesh(g, mat);
    t.visible = false;
    aimRig.armR.add(t);
    return t;
  });
  const aimer: HeroHandle = {
    rig: aimRig,
    rifle,
    axe: axe ?? rifle,
    pickaxe: pickaxe ?? rifle,
    phase: 0,
    run: 0,
    aim: 0,
  };

  const b = new Builder();
  const flat = new Builder();
  chopBlock(b);
  digHole(b, flat);
  add(b);
  add(flat);
  const sad = saddleBuilder();
  const saddleGeo = sad.geometry(true);
  geos.push(saddleGeo);
  const saddleMesh = new Mesh(saddleGeo, mat);
  root.add(saddleMesh);
  const cb = new Builder();
  ball(cb, V(0, 0, 0), 0.1, 0.08, 0.1, [0.42, 0.31, 0.2], 8);
  const clodGeo = faceted(cb);
  geos.push(clodGeo);
  const clod = new Mesh(clodGeo, mat);
  root.add(clod);

  const buddyHolder = new Group();
  buddyHolder.position.copy(RING);
  buddyHolder.scale.setScalar(BUDDY_SCALE);
  const mountHolder = new Group();
  mountHolder.position.copy(RIDE_RING);
  mountHolder.scale.setScalar(MOUNT_SCALE);
  root.add(buddyHolder, mountHolder);

  const critters = makeCritters(biome, CRITTER_HOMES, mat);
  root.add(critters.group);
  return {
    root,
    parade,
    chopper,
    digger,
    walker,
    rider,
    aimer,
    saddle: saddleMesh,
    clod,
    buddyHolder,
    mountHolder,
    critters,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const p of parts) p.dispose();
      for (const m of mats) m.dispose();
      critters.dispose();
    },
  };
}

/** A parade explorer: breathing, a wave (0..1 of it), a jump (0..1). */
function paradePose(k: number, now: number, wave: number, jump: number): HeroPose {
  const breathe = Math.sin(now * 1.6 + k) * 0.012;
  const hop = Math.sin(Math.PI * jump);
  const w = Math.sin(Math.PI * wave);
  return {
    y: breathe + hop * 0.38 - (jump > 0 && jump < 0.15 ? 0.08 : 0),
    look: Math.sin(now * 0.4 + k * 1.3) * 0.25 * (1 - w),
    nod: -0.05,
    armR: -0.1 * w,
    outR: 0.1 + w * (2.5 + Math.sin(now * 12) * 0.35) + hop * 2.6,
    outL: 0.1 + hop * 2.6,
    kneeL: hop * 0.5,
    kneeR: hop * 0.5,
    legL: -hop * 0.25,
    legR: -hop * 0.25,
  };
}

/** Chopping: lift the axe over the head, bring it down on the log, a breath, again. */
const CHOP_PERIOD = 1.7;
function chopPose(now: number): HeroPose {
  const f = (now / CHOP_PERIOD) % 1;
  const up = smooth(0, 0.45, f);
  const down = smooth(0.55, 0.66, f);
  const back = smooth(0.85, 1, f);
  const th = -0.4 - 2.5 * up + 2.0 * down;
  const arm = f < 0.85 ? th : -0.4 - 0.5 * (1 - back);
  return {
    lean: 0.3 * down * (1 - back) - 0.08 * up * (1 - down),
    y: -0.04 * down * (1 - back),
    kneeL: 0.15 + 0.15 * down * (1 - back),
    kneeR: 0.15 + 0.15 * down * (1 - back),
    legL: -0.12,
    legR: 0.12,
    spread: 0.12,
    armL: arm,
    armR: arm,
    outL: -0.18,
    outR: -0.12,
    nod: 0.2 * down,
  };
}

/** Digging: push the shovel in, lever it up, turn and toss the earth onto the heap. */
const DIG_PERIOD = 2.4;
function digPose(now: number): { pose: HeroPose; toss: number } {
  const f = (now / DIG_PERIOD) % 1;
  const push = smooth(0, 0.25, f);
  const lift = smooth(0.3, 0.5, f);
  const turn = smooth(0.5, 0.65, f);
  const back = smooth(0.75, 1, f);
  const th = -0.55 - 0.15 * push - 0.75 * lift * (1 - back) + 0.2 * back;
  return {
    pose: {
      lean: 0.32 * push * (1 - lift * 0.6) * (1 - back),
      twist: 0.75 * turn * (1 - back),
      y: -0.05 * push * (1 - back),
      kneeL: 0.2 + 0.25 * push * (1 - back),
      kneeR: 0.2 + 0.25 * push * (1 - back),
      legL: -0.15,
      legR: 0.15,
      spread: 0.1,
      armL: th + 0.15,
      armR: th,
      outL: -0.15,
      outR: -0.05,
      nod: 0.25,
    },
    toss: smooth(0.58, 0.8, f),
  };
}

interface Live {
  buddy: Creature | null;
  mount: Creature | null;
  eye: PerspectiveCamera;
  walkPhase: number;
  gone: boolean;
}

/** Each frame: everyone's pose, the buddy and the mount on their rounds, the animals. */
function animate(made: Made, live: Live, t: number, now: number, step: number, camera: Camera) {
  made.parade.forEach((h, k) => {
    const wave = smooth(0, 1, (t - WAVE_AT(k)) / 1.6) * (t - WAVE_AT(k) < 1.6 ? 1 : 0);
    const jump = t > JUMP[0] && t < JUMP[1] ? (t - JUMP[0]) / (JUMP[1] - JUMP[0]) : 0;
    poseHero(h.rig, paradePose(k, now, t > WAVE_AT(k) ? wave : 0, jump));
  });

  poseHero(made.chopper.rig, chopPose(now));
  driveHero(made.aimer, {
    dt: step,
    time: now,
    moving: false,
    running: false,
    riding: false,
    aim: now % 6 > 2.5 ? 1 : 0,
    crouch: 0,
  });
  const d = digPose(now);
  poseHero(made.digger.rig, d.pose);
  // The clod of earth flies from the shovel onto the heap.
  const c = made.clod;
  c.visible = d.toss > 0 && d.toss < 1;
  c.position.set(
    DIG.x + 0.5 + d.toss * 0.8,
    0.4 + Math.sin(Math.PI * d.toss) * 0.6 + (1 - d.toss) * 0.3,
    DIG.z + 1.0 + d.toss * 0.1,
  );

  syncCreatureLight();
  const run = smooth(1, 1.6, t) * (1 - smooth(6.6, 7.2, t));
  const eye = live.eye;
  const buddy = live.buddy;
  if (buddy) {
    const holder = made.buddyHolder;
    const speedW = 0.55 + 1.6 * run;
    const cmd = idleCommand();
    cmd.speed = speedW / BUDDY_SCALE;
    cmd.turn = -speedW / WALK_R;
    holder.updateMatrixWorld();
    eye.position.copy(camera.position);
    holder.worldToLocal(eye.position);
    buddy.update(step, cmd, () => 0, eye);
    // The walker goes beside it, a step towards the ring's middle.
    const bx = RING.x + buddy.rig.bodyX * BUDDY_SCALE;
    const bz = RING.z + buddy.rig.bodyZ * BUDDY_SCALE;
    const h = buddy.rig.heading;
    const toMid = V(RING.x - bx, 0, RING.z - bz).normalize();
    const w = made.walker.rig.root;
    w.position.set(
      bx + toMid.x * 1.0 + Math.sin(h) * 0.4,
      0,
      bz + toMid.z * 1.0 + Math.cos(h) * 0.4,
    );
    w.rotation.y = h;
    live.walkPhase += ((step * speedW) / (1.1 + 0.8 * run)) * Math.PI * 2;
    poseHero(made.walker.rig, stride(live.walkPhase, run));
  } else {
    poseHero(made.walker.rig, {});
  }
  const mount = live.mount;
  if (mount) {
    const holder = made.mountHolder;
    const speedW = 0.75;
    const cmd = idleCommand();
    cmd.speed = speedW / MOUNT_SCALE;
    // Heading the other way round, it turns the other way too.
    cmd.turn = speedW / RIDE_R;
    holder.updateMatrixWorld();
    eye.position.copy(camera.position);
    holder.worldToLocal(eye.position);
    mount.update(step, cmd, () => 0, eye);
    const spine = mount.asset.desc.joints.findIndex((j) => j.name === 'spine');
    const p = mount.rig.jointWorld(spine, V(0, 0, 0));
    const seat = V(
      RIDE_RING.x + p.x * MOUNT_SCALE,
      (p.y + SEAT_UP) * MOUNT_SCALE,
      RIDE_RING.z + p.z * MOUNT_SCALE,
    );
    const h = mount.rig.heading;
    made.saddle.position.copy(seat);
    made.saddle.rotation.y = h;
    const r = made.rider.rig.root;
    r.position.set(seat.x, seat.y - HIP_Y + 0.08, seat.z);
    r.rotation.y = h;
    poseHero(made.rider.rig, seated(now * 4));
    made.saddle.visible = true;
    r.visible = true;
  } else {
    made.saddle.visible = false;
    made.rider.rig.root.visible = false;
  }
  for (const cr of made.critters.list) poseCritter(cr, now);
}

export function HeroShow({
  biome,
  at,
  sound,
}: {
  biome: BiomeId;
  at: { x: number; y: number; z: number };
  sound: SoundScape;
}) {
  const made = useMemo(() => make(biome), [biome]);
  const ref = useRef<Live>({
    buddy: null,
    mount: null,
    eye: new PerspectiveCamera(),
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
        // Each starts on its round heading so, turning steadily, it circles the ring's middle.
        live.buddy = new Creature(t, 1, { x: WALK_R / BUDDY_SCALE, z: 0, heading: 0 }, flat);
        live.mount = new Creature(d, 0, { x: RIDE_R / MOUNT_SCALE, z: 0, heading: Math.PI }, flat);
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
      live.buddy = null;
      live.mount = null;
      made.dispose();
    };
  }, [made]);

  useFrame(({ clock, camera }, dt) => {
    const live = ref.current;
    const prev = show.t;
    if (show.playing) {
      show.t += Math.min(dt, 0.1);
      if (show.t >= HERO_END) {
        show.t = HERO_END;
        show.playing = false;
      }
    }
    const t = show.t;
    const now = clock.elapsedTime;
    const step = Math.min(dt, 0.1);
    const crossed = (moment: number) => prev < moment && t >= moment && show.playing;
    if (crossed(1)) sound.play(runSound, 0.4);
    if (crossed(JUMP[0])) sound.play(whooshSound, 0.5);
    if (crossed(JUMP[1])) sound.play(thudSound, 0.3);

    const fc = (now / CHOP_PERIOD) % 1;
    const fcPrev = ((now - step) / CHOP_PERIOD) % 1;
    if (show.playing && fcPrev < 0.64 && fc >= 0.64) sound.play(chopSound, 0.25);
    const fd = (now / DIG_PERIOD) % 1;
    if (show.playing && ((now - step) / DIG_PERIOD) % 1 < 0.2 && fd >= 0.2)
      sound.play(thudSound, 0.15);
    animate(made, live, t, now, step, camera);
    show.label = t >= 6 ? 1 : 0;
  });
  return <primitive object={made.root} position={[at.x, at.y, at.z]} />;
}
