import {
  Group,
  Mesh,
  MeshStandardMaterial,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
  type Camera,
} from 'three';

import { Creature } from '@/components/jungle/creatures/creature';
import type { CreatureAsset } from '@/components/jungle/creatures/creatureAsset';
import { syncCreatureLight } from '@/components/jungle/creatures/creatureMaterial';
import { idleCommand, type Command, type StepEvent } from '@/components/jungle/creatures/motion';
import { jointIndex, type Coloring } from '@/components/jungle/creatures/species';
import { swimBeat, swimDip } from '@/components/jungle/creatures/swim';
import { frameState } from '@/components/three/frameState';
import { sleepTexture, sparkleTexture, zzzTexture } from '@/components/three/sprites';
import { warmLater } from '@/components/three/warmList';
import { SPECIES } from '@/game/species';
import type { DinoColor } from '@/game/types';
import { BODY_SIZE } from '@/game/world3d/bodySize';
import { FLY_HEIGHT, needOf, type WildDino } from '@/game/world3d/hunt';
import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { dinoAssets } from './dinoAssets';
import { STEPS_NEAR, worldSteps } from './worldSteps';

/** What the scene needs to draw a wild dinosaur (set by the game's view, changes rarely). */
export interface WildLook {
  id: string;
  species: WildDino['species'];
  color: DinoColor;
  baby: boolean;
  /** A poachers' predator (guard or raider) in a red harness. */
  collar: boolean;
}

/** The colourings by place (the child's rule): jungle and swamp, dry lands, rocks, pines, snow. */
export const PAINT_OF: Record<Biome, number> = {
  jungle: 0,
  swamp: 0,
  forest: 0,
  lake: 0,
  meadow: 0,
  desert: 1,
  rocky: 2,
  volcano: 2,
  pine: 3,
  snow: 4,
};

/** The rare colours on top of the place's colouring. */
export function dinoPaint(base: Coloring, color: DinoColor): Coloring | null {
  switch (color) {
    case 'gold':
      return { ...base, back: '#d9a62e', belly: '#f4dc8a', pattern: '#a8741c', accent: '#ffd45a' };
    case 'white':
      return { ...base, back: '#eeeeea', belly: '#fbfbf8', pattern: '#c9ccd2', accent: '#dfe4ea' };
    case 'black':
      return { ...base, back: '#2a2a30', belly: '#4a4650', pattern: '#15151a', accent: '#5a4a70' };
    case 'striped':
      return { ...base, pattern: '#2a2018', kind: 1, size: Math.max(0.4, base.size) };
    case 'spotted':
      return { ...base, pattern: '#3a2818', kind: 2, size: Math.max(0.35, base.size) };
    case 'rainbow':
      return { ...base, back: '#e0508a', belly: '#ffe27a', pattern: '#4aa8ff', kind: 1 };
    case 'crystal':
      return { ...base, back: '#9fd8f0', belly: '#e8f8ff', pattern: '#5ab0e0', accent: '#c8f0ff' };
    case 'glow':
      return { ...base, back: '#5ad86a', belly: '#d8ff8a', pattern: '#2a9a4a', accent: '#b8ff6a' };
    default:
      return null;
  }
}

interface Walker {
  look: WildLook;
  c: Creature;
  cmd: Command;
  /** The young of a species without a body of its own: its parent's body, smaller. */
  scale: number;
  head: number;
  zzz: Sprite;
  dots: Sprite;
  sparkle: Sprite | null;
  collar: Mesh | null;
  seed: number;
  skip: number;
  owed: number;
  /** The last sleep marks drawn (the texture changes only when they do). */
  drawn: string;
}

const _v = new Vector3();
const _look = new Vector3();
const COLLAR = warmLater(new MeshStandardMaterial({ color: '#d32f2f', emissive: '#5a0000' }));
/** Beyond this the animal is hidden (the haze has it) and not worked out at all. */
const HIDE = 420;

/** The feet of the animals near the camera (one function each: nothing made per frame). */
const heavyStep = (e: StepEvent) => worldSteps.current?.dinoStep(e, true);
const lightStep = (e: StepEvent) => worldSteps.current?.dinoStep(e, false);

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The wild dinosaurs in their new bodies, driven by the game's rules: each body walks to where
 * the simulation has the animal, as fast as it goes there and facing its way; it grazes with
 * its head down, looks round, chases with its mouth open, flies (the fliers) and swims (the sea
 * reptiles), and asleep it crouches with its eyes shut under a "Zzz".
 */
export class DinoHerd {
  readonly root = new Group();
  private readonly walkers = new Map<string, Walker>();
  private seeds = 0;

  constructor(private readonly world: World) {
    this.root.name = 'wild-dinos';
  }

  /** The animals the game shows now: new ones come in, gone ones leave. */
  sync(looks: readonly WildLook[], wild: readonly WildDino[]): void {
    const want = new Set(looks.map((l) => l.id));
    for (const [id, w] of this.walkers) {
      if (want.has(id)) continue;
      this.drop(w);
      this.walkers.delete(id);
    }
    for (const look of looks) {
      const had = this.walkers.get(look.id);
      if (had?.look.color === look.color && had.look.collar === look.collar) continue;
      if (had) {
        this.drop(had);
        this.walkers.delete(look.id);
      }
      const d = wild.find((x) => x.id === look.id);
      const w = d ? this.make(look, d) : null;
      if (w) this.walkers.set(look.id, w);
    }
  }

  private make(look: WildLook, d: WildDino): Walker | null {
    const young = look.baby ? dinoAssets.young.get(look.species) : undefined;
    const asset: CreatureAsset | undefined = young ?? dinoAssets.bodies.get(look.species);
    if (!asset) return null;
    const world = this.world;
    const home = d.home;
    const paint = PAINT_OF[world.biome(home.x, home.z)];
    const ground = (x: number, z: number) => world.height(x, z);
    const c = new Creature(asset, paint, { x: d.x, z: d.z, heading: d.angle }, ground);
    const base = asset.desc.colorings[paint] ?? asset.desc.colorings[0];
    const rare = dinoPaint(base, look.color);
    if (rare) c.paint(rare);
    c.nearDistance = 55;
    c.useCoarseFar();
    c.castShadows(true);
    const scale = look.baby && !young ? 0.55 : 1;
    c.group.scale.setScalar(scale);
    this.root.add(c.group);
    const zzz = new Sprite(
      new SpriteMaterial({ map: zzzTexture(), transparent: true, depthWrite: false }),
    );
    zzz.visible = false;
    const dots = new Sprite(
      new SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }),
    );
    dots.visible = false;
    this.root.add(zzz, dots);
    let sparkle: Sprite | null = null;
    if (look.color !== 'normal') {
      sparkle = new Sprite(
        new SpriteMaterial({ map: sparkleTexture(), transparent: true, depthWrite: false }),
      );
      this.root.add(sparkle);
    }
    let collar: Mesh | null = null;
    if (look.collar) {
      // The poachers' trained predators wear a red harness round the base of the neck.
      const g = asset.desc.gait;
      const bone = c.group.getObjectByName(g.neck[0] ?? g.head);
      const size = BODY_SIZE[look.species];
      const r = Math.max(0.25, size.width * 0.2);
      collar = new Mesh(new TorusGeometry(r, Math.max(0.05, r * 0.14), 6, 18), COLLAR);
      bone?.add(collar);
    }
    return {
      look,
      c,
      cmd: idleCommand(),
      scale,
      head: jointIndex(asset.desc, asset.desc.gait.head),
      zzz,
      dots,
      sparkle,
      collar,
      seed: this.seeds++,
      skip: 0,
      owed: 0,
      drawn: '',
    };
  }

  private drop(w: Walker): void {
    w.c.group.removeFromParent();
    w.c.dispose();
    for (const s of [w.zzz, w.dots, w.sparkle]) {
      if (!s) continue;
      s.removeFromParent();
      s.material.dispose();
    }
    w.collar?.geometry.dispose();
  }

  /** Every frame: each animal follows its place in the simulation. */
  frame(wild: readonly WildDino[], camera: Camera, time: number, dt: number): void {
    syncCreatureLight();
    const world = this.world;
    const eye = camera.position;
    for (const d of wild) {
      const w = this.walkers.get(d.id);
      if (!w) continue;
      const dist = Math.hypot(d.x - eye.x, d.z - eye.z);
      const hidden = dist > HIDE;
      w.c.group.visible = !hidden;
      if (hidden) {
        w.zzz.visible = false;
        w.dots.visible = false;
        if (w.sparkle) w.sparkle.visible = false;
        continue;
      }
      // Far away, the animal is worked out less often (with the time saved up).
      w.owed += dt;
      w.skip--;
      if (w.skip > 0) continue;
      w.skip = dist > 200 ? 4 : dist > 90 ? 2 : 1;
      const step = Math.min(0.25, w.owed);
      w.owed = 0;
      this.drive(w, d, world, camera, time, step);
    }
  }

  private drive(w: Walker, d: WildDino, world: World, camera: Camera, time: number, dt: number) {
    const c = w.c;
    const desc = c.asset.desc;
    const sp = SPECIES[d.species];
    const rig = c.rig;
    const cmd = w.cmd;
    const sleeping = d.mode === 'sleep';
    const ground = (x: number, z: number) => world.height(x, z);
    cmd.speed = 0;
    cmd.turn = 0;
    cmd.look = null;
    cmd.jaw = 0;
    cmd.crouch = 0;
    cmd.brow = 0;
    cmd.air = null;
    cmd.bend = 0;
    c.closed += ((sleeping ? 1 : 0) - c.closed) * Math.min(1, dt * 3);
    const size = BODY_SIZE[d.species];
    if (sp.water) {
      // Swimming at the surface: the back out of the water, now and then a short dive.
      const dip = swimDip(desc, time, w.seed);
      const moving = Math.min(1, d.speed / Math.max(0.5, desc.gait.speed));
      cmd.air = {
        x: d.x,
        z: d.z,
        y:
          WATER_LEVEL -
          desc.thickRef * 0.3 +
          Math.sin(time * 0.7 + w.seed) * desc.thickRef * 0.08 +
          (sleeping ? 0 : dip.dy),
        yaw: rig.heading + wrap(d.angle - rig.heading) * Math.min(1, dt * 3),
        pitch: sleeping ? 0 : -dip.pitch,
        roll: -wrap(d.angle - rig.heading) * 0.5,
        flap: time * swimBeat(desc) * (0.4 + 0.6 * moving) + w.seed,
        amp: sleeping ? 0.15 : 0.5 + 0.5 * moving,
      };
    } else if (sp.flies && !sleeping) {
      // Fliers keep in the air over the land, beating their wings, gliding when slow.
      const lift = Math.max(FLY_HEIGHT * 1.5, size.height * 1.2);
      const turn = wrap(d.angle - rig.heading);
      cmd.air = {
        x: d.x,
        z: d.z,
        y: world.height(d.x, d.z) + lift + Math.sin(time * 2 + d.x) * 0.5,
        yaw: rig.heading + turn * Math.min(1, dt * 3),
        pitch: 0,
        roll: -turn * 0.6,
        flap: time * 6 + w.seed,
        amp: d.speed > 0.5 ? 0.8 : 0.45,
      };
    } else {
      // On foot: walk to where the rules have it, at its speed, turning its way.
      const off = Math.hypot(d.x - rig.x, d.z - rig.z);
      if (off > Math.max(8, size.length)) {
        rig.x = d.x;
        rig.z = d.z;
        rig.heading = d.angle;
        rig.land(ground);
      } else {
        const k = Math.min(1, dt * 3);
        rig.x += (d.x - rig.x) * k;
        rig.z += (d.z - rig.z) * k;
      }
      cmd.speed = sleeping ? 0 : d.speed;
      cmd.turn = sleeping ? 0 : wrap(d.angle - rig.heading) * 3;
      if (sleeping) {
        cmd.crouch = 1;
        _look.set(
          d.x + Math.sin(d.angle) * size.length,
          world.height(d.x, d.z) - 1,
          d.z + Math.cos(d.angle) * size.length,
        );
        cmd.look = _look;
      } else if (d.mode === 'idle' && d.act === 'graze') {
        // Grazing: the head down to the plants in front, chewing.
        const reach = size.length * 0.45;
        _look.set(
          d.x + Math.sin(d.angle) * reach,
          world.height(d.x, d.z),
          d.z + Math.cos(d.angle) * reach,
        );
        cmd.look = _look;
        cmd.jaw = 0.25 + 0.25 * Math.sin(time * 5 + w.seed);
      } else if (d.mode === 'chase' || d.mode === 'raid') {
        cmd.brow = -1;
        cmd.jaw = 0.35 + 0.25 * Math.sin(time * 3 + w.seed);
      } else if (d.mode === 'flee' || d.mode === 'retreat') {
        cmd.brow = 1;
      }
    }
    // Near the camera the feet leave prints and puffs (on land, not in the air or the sea).
    const near =
      !sp.water &&
      cmd.air === null &&
      Math.hypot(rig.x - camera.position.x, rig.z - camera.position.z) < STEPS_NEAR;
    c.update(dt, cmd, ground, camera, near ? (desc.gait.heavy ? heavyStep : lightStep) : undefined);

    // The marks above the head: "Zzz" asleep, the sleep dots while it gets drowsy, a sparkle
    // for a rare colour.
    rig.jointWorld(w.head, _v);
    const top = _v.y + Math.max(0.6, size.height * 0.15) * w.scale;
    const big = Math.max(1, size.height * 0.25 * w.scale);
    w.zzz.visible = sleeping;
    if (sleeping) {
      const rise = (time * 0.45 + d.x * 0.1) % 1;
      w.zzz.position.set(_v.x + Math.sin(time * 2 + d.z) * 0.2, top + rise * 1.4 * big, _v.z);
      w.zzz.scale.set(1.9 * big * (0.8 + rise * 0.3), 0.95 * big * (0.8 + rise * 0.3), 1);
      w.zzz.material.opacity = rise < 0.15 ? rise / 0.15 : rise > 0.75 ? (1 - rise) / 0.25 : 1;
    }
    const drowsy = !sleeping && (d.sleepiness > 0 || frameState.target === d.id);
    w.dots.visible = drowsy;
    if (drowsy) {
      w.dots.position.set(_v.x, top + 0.2, _v.z);
      w.dots.scale.set(big, big * 0.5, 1);
      const key = `${d.sleepiness}/${needOf(d)}`;
      if (key !== w.drawn) {
        w.drawn = key;
        w.dots.material.map = sleepTexture(d.sleepiness, needOf(d));
        w.dots.material.needsUpdate = true;
      }
    }
    if (w.sparkle) {
      w.sparkle.visible = true;
      w.sparkle.position.set(_v.x, top + 0.8 * big, _v.z);
      w.sparkle.scale.set(0.6 * big, 0.3 * big, 1);
    }
  }

  /** Builds every body's shaders before the first dinosaur comes into sight. */
  warm(): Creature[] {
    const made: Creature[] = [];
    const first = dinoAssets.bodies.values().next().value;
    if (!first) return made;
    const c = new Creature(first, 0, { x: 0, z: 0, heading: 0 }, () => -900);
    c.castShadows(true);
    c.warmup(true);
    c.group.traverse((o) => {
      o.frustumCulled = false;
    });
    c.group.position.y = -900;
    this.root.add(c.group);
    made.push(c);
    return made;
  }

  /** The hunt's target and the tests: where an animal's body is now. */
  bodyAt(id: string): { x: number; z: number } | null {
    const w = this.walkers.get(id);
    return w ? { x: w.c.rig.x, z: w.c.rig.z } : null;
  }

  get count(): number {
    return this.walkers.size;
  }

  dispose(): void {
    for (const w of this.walkers.values()) this.drop(w);
    this.walkers.clear();
  }
}

/** Each frame: the bodies follow the rules; the first frames build every body's shaders. */
export function herdFrame(
  herd: DinoHerd,
  warm: { left: number; bodies: Creature[] },
  looks: readonly WildLook[],
  sim: { hunt: { wild: readonly WildDino[] } },
  camera: Camera,
  time: number,
  dt: number,
): void {
  if (dinoAssets.settled && warm.left === 0 && warm.bodies.length === 0) {
    warm.bodies = herd.warm();
    warm.left = 4;
  }
  if (warm.left > 0 && --warm.left === 0) {
    // Out of the scene but not thrown away: while its materials live, their shaders stay built
    // (thrown away, the last far dinosaur gone took the shader with it, and the next one seen
    // had to wait for it to be built again).
    for (const c of warm.bodies) c.group.removeFromParent();
    warm.left = -1;
  }
  if (herd.count < looks.length) herd.sync(looks, sim.hunt.wild);
  herd.frame(sim.hunt.wild, camera, time, Math.min(dt, 0.1));
}

/** The poacher leading a raider walks a little behind and beside it. */
export function leashAt(g: Group, d: WildDino, world: World): void {
  const back = bodyLength(d) * 0.5 + 1.6;
  const x = d.x - Math.sin(d.angle) * back + Math.cos(d.angle) * 0.6;
  const z = d.z - Math.cos(d.angle) * back - Math.sin(d.angle) * 0.6;
  g.position.set(x, world.height(x, z), z);
  g.rotation.y = d.angle;
}

const bodyLength = (d: WildDino) => BODY_SIZE[d.species].length * (d.baby ? 0.5 : 1);
