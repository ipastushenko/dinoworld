import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Scene,
  type WebGLRenderer,
  type Camera,
  type Material,
} from 'three';

import { BODY_IDS } from '@/components/jungle/creatures/allBodies';
import { Creature } from '@/components/jungle/creatures/creature';
import { loadCreature, type CreatureAsset } from '@/components/jungle/creatures/creatureAsset';
import { syncCreatureLight } from '@/components/jungle/creatures/creatureMaterial';
import { idleCommand, type AirPose, type Command } from '@/components/jungle/creatures/motion';
import { swimBeat, swimDip } from '@/components/jungle/creatures/swim';
import { extent } from '@/components/jungle/creatures/warp';
import { canvasFont, textSprite } from '@/components/three/sprites';
import { SPECIES } from '@/game/species';
import { useText } from '@/i18n/lang';

import { show } from './show';
import { ZOO_END } from './things';
import { layout, POND_R, type Spot } from './zooPlan';

/**
 * The dinosaur park (?look=zoo): every species of the game in its new body, all at once, loaded
 * before the park opens. Five paddocks round a pond — the hunters, the long-necks, the beaked
 * plant-eaters, the dinosaurs' neighbours, and a meadow the fliers circle over; the sea reptiles
 * and the sea turtles swim in the pond. Each animal walks a round of its own beside its name.
 * "Feed": everyone stops and turns to look at the feeding place in the middle of its paddock.
 */

/** The pond's surface over the ground: low, and opaque (see-through water cost too much). */
const WATER_Y = 0.5;

interface Animal {
  spot: Spot;
  c: Creature;
  label: Sprite;
  angle: number;
  dir: number;
  /** Its own number (so the swimmers do not all dive at once). */
  seed: number;
  /** Frames to skip between updates when far (and the time saved up). */
  skip: number;
  owed: number;
}

/** A name sign: a wide rounded label, the letters made smaller to fit a long name. */
const nameTexture = (text: string) =>
  textSprite(
    `zoo-name-${text}`,
    (ctx, w, h) => {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, 18);
      ctx.fill();
      let size = 40;
      ctx.font = canvasFont(`bold ${size}px`);
      const wide = ctx.measureText(text).width;
      if (wide > w - 40) {
        size = Math.floor((size * (w - 40)) / wide);
        ctx.font = canvasFont(`bold ${size}px`);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3b2a17';
      ctx.fillText(text, w / 2, h / 2 + 2);
    },
    448,
    72,
  );

interface Park {
  root: Group;
  animals: Animal[];
  pond: Mesh;
  mats: Material[];
  eye: PerspectiveCamera;
  loaded: number;
  total: number;
  /** Everyone in place; then their shaders are built before the park counts as ready. */
  placed: boolean;
  compiling: boolean;
  ready: boolean;
  gone: boolean;
}

declare global {
  interface Window {
    __zoo?: {
      loaded: () => number;
      total: () => number;
      ready: () => boolean;
      info: () => Record<string, number>;
    };
  }
}

const flat = () => 0;
const _p = new Vector3();
const _cam = new Vector3();

function makePark(): Park {
  const root = new Group();
  const mats: Material[] = [];
  const water = new MeshBasicMaterial({ color: '#3a6f86' });
  mats.push(water);
  const pond = new Mesh(new CircleGeometry(POND_R, 96).rotateX(-Math.PI / 2), water);
  pond.position.y = WATER_Y;
  root.add(pond);
  return {
    root,
    animals: [],
    pond,
    mats,
    eye: new PerspectiveCamera(),
    loaded: 0,
    total: BODY_IDS.length,
    placed: false,
    compiling: false,
    ready: false,
    gone: false,
  };
}

function animate(park: Park, t: number, dt: number, camera: Camera, feeding: boolean) {
  syncCreatureLight();
  _cam.copy(camera.position).sub(park.root.position);
  park.eye.position.copy(_cam);
  let near = 0;
  for (const a of park.animals) {
    const { spot, c } = a;
    // Far away, the animal is worked out less often (with the time saved up).
    const dist = Math.hypot(spot.cx - _cam.x, spot.cz - _cam.z);
    a.owed += dt;
    a.skip--;
    if (a.skip > 0) continue;
    a.skip = dist > 240 ? 4 : dist > 120 ? 2 : 1;
    const step = Math.min(0.2, a.owed);
    a.owed = 0;
    if (dist < 120) near++;
    const d = c.asset.desc;
    const g = d.gait;
    const cmd: Command = idleCommand();
    if (spot.kind === 'walk') {
      if (!feeding) {
        cmd.speed = g.speed * 0.7;
        cmd.turn = (a.dir * cmd.speed) / spot.r;
      } else {
        cmd.look = _p.copy(spot.feed).setY(1);
      }
    } else {
      const speed = spot.kind === 'fly' ? Math.max(3, g.speed * 4) : g.speed * 1.1;
      if (!feeding || spot.kind === 'fly') a.angle += (a.dir * step * speed) / spot.r;
      const pose: AirPose = {
        x: spot.cx + Math.cos(a.angle) * spot.r,
        z: spot.cz + Math.sin(a.angle) * spot.r,
        y:
          spot.kind === 'fly'
            ? spot.h
            : // Swimming at the surface: the back out of the water, the rest hidden under it;
              // now and then a short dive.
              WATER_Y -
              d.thickRef * 0.3 +
              Math.sin(t * 0.7 + a.angle) * d.thickRef * 0.08 +
              swimDip(d, t, a.seed).dy,
        yaw: Math.atan2(-Math.sin(a.angle) * a.dir, Math.cos(a.angle) * a.dir),
        pitch: spot.kind === 'fly' ? 0 : -swimDip(d, t, a.seed).pitch,
        roll: (spot.kind === 'fly' ? -0.2 : -0.28) * a.dir,
        flap: t * (spot.kind === 'fly' ? 6 : swimBeat(d)) + a.angle * 3,
        amp: spot.kind === 'fly' ? 0.8 : 1,
      };
      cmd.air = pose;
    }
    c.update(step, cmd, flat, park.eye);
    const head = d.joints.find((j) => j.name === g.head)?.at[1] ?? 1;
    a.label.position.set(
      c.rig.bodyX,
      (spot.kind === 'fly' ? spot.h : 0) + Math.max(head, 1) * 1.25 + 0.6,
      c.rig.bodyZ,
    );
    a.label.visible = dist < 65;
  }
  return near;
}

/**
 * Every part of every animal is built before the gates open, the eyes and the near body
 * (hidden far away) too: nothing appears late when you come close.
 */
function warm(park: Park, gl: WebGLRenderer, scene: Scene, camera: Camera) {
  if (!park.placed || park.compiling) return;
  park.compiling = true;
  for (const a of park.animals) a.c.warmup(true);
  void gl.compileAsync(scene, camera).then(() => {
    for (const a of park.animals) a.c.warmup(false);
    park.ready = !park.gone;
  });
}

/** Every body first (the park opens with everyone in it), then each in its place. */
async function loadPark(park: Park, names: Record<string, { name: string } | undefined>) {
  const game = SPECIES as Record<string, { emoji: string } | undefined>;
  const assets = await Promise.all(
    BODY_IDS.filter((id) => !id.endsWith('-young')).map((id) =>
      loadCreature(id).then((asset) => {
        park.loaded++;
        return [id, asset] as [string, CreatureAsset];
      }),
    ),
  );
  park.total = assets.length;
  if (park.gone) return;
  const lengths = Object.fromEntries(assets.map(([id, a]) => [id, extent(a.desc).length]));
  const water = new Set(assets.filter(([, a]) => a.desc.water).map(([id]) => id));
  const byId = new Map(assets);
  layout(lengths, water).forEach((spot, k) => {
    const asset = byId.get(spot.id);
    if (!asset) return;
    const dir = k % 2 ? 1 : -1;
    const angle = (k * 2.39) % (Math.PI * 2);
    const c = new Creature(
      asset,
      k % 3,
      {
        x: spot.cx + Math.cos(angle) * spot.r,
        z: spot.cz + Math.sin(angle) * spot.r,
        heading: Math.atan2(-Math.sin(angle) * dir, Math.cos(angle) * dir),
      },
      flat,
    );
    // In a crowd the near body only close up, and a much lighter far body: a hundred bending
    // bodies cost the graphics card most in their vertices.
    c.nearDistance = 60;
    c.useCoarseFar();
    park.root.add(c.group);
    const n = names[spot.id]?.name ?? spot.id;
    const map = nameTexture(`${game[spot.id]?.emoji ?? ''} ${n}`);
    if (!map) return;
    const m = new SpriteMaterial({ map, transparent: true, depthWrite: false });
    park.mats.push(m);
    const label = new Sprite(m);
    label.scale.set((0.55 * 448) / 72, 0.55, 1);
    label.visible = false;
    park.root.add(label);
    park.animals.push({ spot, c, label, angle, dir, seed: k, skip: k % 3, owed: 0 });
  });
  park.placed = true;
}

/** Opening the park: loading everyone, and the hooks for the pictures. */
function startPark(park: Park, names: Record<string, { name: string } | undefined>) {
  park.gone = false;
  void loadPark(park, names);
  window.__zoo = {
    loaded: () => park.loaded,
    total: () => park.total,
    ready: () => park.ready,
    info: () => ({ animals: park.animals.length }),
  };
}

function stopPark(park: Park) {
  park.gone = true;
  for (const a of park.animals) {
    a.c.group.removeFromParent();
    a.c.dispose();
  }
  park.animals.length = 0;
  for (const m of park.mats) m.dispose();
  park.pond.geometry.dispose();
  delete window.__zoo;
}

export function ZooShow({ at }: { at: { x: number; y: number; z: number } }) {
  const { dict } = useText();
  const park = useMemo(() => makePark(), []);
  const names = useRef(dict.species as Record<string, { name: string } | undefined>);
  useEffect(() => {
    startPark(park, names.current);
    return () => {
      stopPark(park);
    };
  }, [park]);

  useFrame(({ clock, camera, gl, scene }, dt) => {
    warm(park, gl, scene, camera);
    if (show.playing) {
      show.t += Math.min(dt, 0.1);
      if (show.t >= ZOO_END) {
        show.t = ZOO_END;
        show.playing = false;
      }
    }
    const feeding = show.playing && show.t > 0.3;
    animate(park, clock.elapsedTime, Math.min(dt, 0.1), camera, feeding);
    // While loading, the line tells how many have come; then it says how many live here.
    show.label = park.ready ? (show.playing ? park.animals.length : 0) : park.loaded;
  });
  return <primitive object={park.root} position={[at.x, at.y, at.z]} />;
}
