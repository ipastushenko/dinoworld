import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState, type RefObject } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  type Group,
  type Points,
  type PointsMaterial,
} from 'three';

import { DinoBody } from '@/components/world/DinoBody';
import type { DinoColor, Species } from '@/game/types';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { FINALE_SECONDS, NEW_KIND_SECONDS, now } from './celebrateShow';
import { DOT } from './dot';
import { frameState } from './frameState';

const CHEER = { current: { speed: 0, mode: 'cheer' as const } };
const MARCH = { current: { speed: 2.5, mode: 'walk' as const } };

/** A small model of a kind in its new body, cheering on the spot (or marching out). */
function Hopper({
  species,
  color,
  fit,
  march = false,
  parts,
}: {
  species: Species;
  color: DinoColor;
  fit: number;
  march?: boolean;
  parts?: Species | undefined;
}) {
  return (
    <DinoBody
      species={species}
      color={color}
      fit={fit}
      motion={march ? MARCH : CHEER}
      parts={parts}
    />
  );
}

/** Sparkles that fly up and fade: around a newcomer, or as fireworks in the sky. */
function Sparkles({ count, groupRef }: { count: number; groupRef?: RefObject<Group | null> }) {
  const ref = useRef<Points>(null);
  const mat = useRef<PointsMaterial>(null);
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    const colors = new Float32Array(count * 3);
    const c = new Color();
    for (let i = 0; i < count; i++) {
      c.setHSL((i * 0.13) % 1, 0.9, 0.62);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(colors, 3));
    return g;
  }, [count]);
  useFrame(({ clock }) => {
    const pts = ref.current;
    if (!pts || (groupRef && !groupRef.current?.visible)) return;
    const pos = geometry.getAttribute('position') as BufferAttribute;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const life = (t * 0.6 + i / count) % 1;
      const a = i * 2.399;
      const r = 0.3 + life * 1.4;
      pos.setXYZ(i, Math.cos(a) * r, 0.4 + life * 2.2, Math.sin(a) * r);
    }
    pos.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={mat}
        size={0.22}
        map={DOT}
        vertexColors
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

/**
 * A kind seen for the first time hops in front of the hero for a few seconds, with sparkles,
 * and then goes off to the farm.
 */
export function NewKindShow({
  world,
  simRef,
}: {
  world: World;
  simRef: RefObject<SimState | null>;
}) {
  const group = useRef<Group>(null);
  const [shown, setShown] = useState(frameState.newKind);
  useFrame(() => {
    if (frameState.newKind !== shown) setShown(frameState.newKind);
    const g = group.current;
    const sim = simRef.current;
    const show = frameState.newKind;
    if (!g || !sim) return;
    const age = show ? now() - show.since : Infinity;
    g.visible = age < NEW_KIND_SECONDS;
    if (!g.visible) return;
    const { x, z, angle } = sim.hero;
    // In front of the hero and a little to the side, so the hero does not hide it.
    const px = x + Math.sin(angle) * 3.2 + Math.cos(angle) * 1.6;
    const pz = z + Math.cos(angle) * 3.2 - Math.sin(angle) * 1.6;
    const hop = Math.abs(Math.sin(age * 5)) * 0.35;
    // It grows in at the start and shrinks away at the end.
    const k = Math.min(1, age * 3, (NEW_KIND_SECONDS - age) * 2);
    g.position.set(px, world.height(px, pz) + hop, pz);
    g.rotation.y = angle + Math.PI + Math.sin(age * 2) * 0.4;
    g.scale.setScalar(Math.max(0.01, k) * 0.8);
  });
  return (
    <group ref={group} visible={false}>
      {shown && (
        <Hopper
          key={shown.species}
          species={shown.species}
          color={shown.color}
          fit={3.5}
          parts={shown.parts}
        />
      )}
      <Sparkles count={60} groupRef={group} />
    </group>
  );
}

const BURSTS = 6;
const PER_BURST = 90;

/** Fireworks over a place: bursts of coloured sparks that open, fall a little and fade. */
function Fireworks({ x, y, z }: { x: number; y: number; z: number }) {
  const ref = useRef<Points>(null);
  const mat = useRef<PointsMaterial>(null);
  const count = BURSTS * PER_BURST;
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    const colors = new Float32Array(count * 3);
    const c = new Color();
    for (let b = 0; b < BURSTS; b++) {
      c.setHSL((b * 0.17 + 0.05) % 1, 0.95, 0.6);
      for (let i = 0; i < PER_BURST; i++) colors.set([c.r, c.g, c.b], (b * PER_BURST + i) * 3);
    }
    g.setAttribute('color', new BufferAttribute(colors, 3));
    return g;
  }, [count]);
  useFrame(() => {
    const pts = ref.current;
    if (!pts) return;
    const pos = geometry.getAttribute('position') as BufferAttribute;
    const t = now();
    for (let b = 0; b < BURSTS; b++) {
      // Each burst goes off at its own moment, again and again.
      const life = (t * 0.45 + b / BURSTS) % 1;
      const cx = Math.sin(b * 2.1) * 18;
      const cz = Math.cos(b * 1.7) * 18;
      const cy = 28 + (b % 3) * 6;
      for (let i = 0; i < PER_BURST; i++) {
        const u = (i + 0.5) / PER_BURST;
        const phi = Math.acos(1 - 2 * u);
        const th = i * 2.399;
        const r = Math.sqrt(life) * 11;
        pos.setXYZ(
          b * PER_BURST + i,
          x + cx + Math.sin(phi) * Math.cos(th) * r,
          y + cy + Math.cos(phi) * r - life * life * 6,
          z + cz + Math.sin(phi) * Math.sin(th) * r,
        );
      }
    }
    pos.needsUpdate = true;
    const m = mat.current;
    if (m) m.opacity = 0.9;
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={mat}
        size={0.9}
        map={DOT}
        vertexColors
        fog={false}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

/** The freed dinosaurs walk out of the Dark Town's gate, one after another. */
function Parade({ world, parade }: { world: World; parade: Species[] }) {
  const group = useRef<Group>(null);
  const dark = world.landmarks.dark;
  useFrame(() => {
    const g = group.current;
    const s = frameState.show;
    if (!g || !s) return;
    const age = now() - s.since;
    g.children.forEach((child, i) => {
      const along = Math.max(0, Math.min(1, (age - 1 - i * 1.2) / 6));
      const x = dark.x + (dark.gate.x - dark.x) * (0.2 + along * 1.6);
      const z = dark.z + (dark.gate.z - dark.z) * (0.2 + along * 1.6) + (i - 1.5) * 1.8;
      child.position.set(x, world.height(x, z) + Math.abs(Math.sin(age * 6 + i)) * 0.15, z);
      child.rotation.y = Math.atan2(dark.gate.x - dark.x, dark.gate.z - dark.z);
      child.visible = age > 1 + i * 1.2;
    });
  });
  return (
    <group ref={group}>
      {parade.map((p, i) => (
        <group key={i}>
          <Hopper species={p} color="normal" fit={4 + i} march />
        </group>
      ))}
    </group>
  );
}

/** The show over the freed Dark Town: fireworks, a rainbow and the freed walking out. */
export function FinaleShow({ world }: { world: World }) {
  const dark = world.landmarks.dark;
  const ground = world.height(dark.x, dark.z);
  const [show, setShow] = useState(frameState.show);
  useFrame(() => {
    const s = frameState.show;
    const over = s && now() - s.since > FINALE_SECONDS + 20;
    const want = over ? null : s;
    if (want !== show) setShow(want);
  });
  if (!show) return null;
  return (
    <group>
      <Fireworks x={dark.x} y={ground} z={dark.z} />
      <Parade world={world} parade={show.parade} />
    </group>
  );
}
