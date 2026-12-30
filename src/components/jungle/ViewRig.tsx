import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';

import { hitsBody } from './creatures/bodies';
import { WATER_Y } from './jungleLayout';
import { changed, setMode, setTime, state, type Mode } from './jungleState';
import { kit } from './kit';
import { TIMES } from './timeOfDay';
import { trip } from './tours';
import { canopyAt, hitsTrunk } from './trunks';

/** Speeds, metres per second: [normal, with Shift]. */
const SPEED: Record<Mode, [number, number]> = { walk: [6, 9], fly: [14, 22], free: [25, 80] };
const EYE = 1.7;
/** Taking off or landing takes this long, seconds. */
const TAKE_OFF = 1.5;
const LOOK_SPEED = 0.0025;

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The ground under the flight: the highest point here and a little ahead. */
function flightGround(x: number, z: number, fx: number, fz: number): number {
  const h = Math.max(
    kit.heightAt(x, z),
    kit.heightAt(x + fx * 15, z + fz * 15),
    kit.heightAt(x + fx * 35, z + fz * 35),
  );
  return Math.max(h, WATER_Y);
}

/** The crowns under the flight, here and a little ahead: the flight keeps above them. */
function flightCanopy(x: number, z: number, fx: number, fz: number): number {
  return Math.max(
    canopyAt(x, z),
    canopyAt(x + fx * 12, z + fz * 12),
    canopyAt(x + fx * 25, z + fz * 25),
  );
}

/**
 * May the eye go there? Inside the plot, and on foot not into deep water, through trunks or
 * through a dinosaur.
 */
function canGo(x: number, z: number, onFoot: boolean): boolean {
  if (Math.abs(x) > kit.plot || Math.abs(z) > kit.plot) return false;
  return !onFoot || (kit.heightAt(x, z) > WATER_Y - 0.6 && !hitsTrunk(x, z) && !hitsBody(x, z));
}

const pressed = (keys: Set<string>, code: string) => (keys.has(code) ? 1 : 0);

/**
 * Moves the eye: on foot (WASD, Shift, mouse drag to look), in flight (F; the wheel changes the
 * height), and a free camera for pictures (C; Q/E down/up). T changes the time of day.
 */
export function ViewRig() {
  const camera = useThree((s) => s.camera);
  const dom = useThree((s) => s.gl.domElement);
  const keysRef = useRef(new Set<string>());
  const motionRef = useRef({ yawRate: 0, dragging: false });

  useEffect(() => {
    const keys = keysRef.current;
    const motion = motionRef.current;
    const typing = (e: KeyboardEvent) =>
      e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      keys.add(e.code);
      const v = state.view;
      if (e.code === 'KeyF' && !e.repeat) setMode(v.mode === 'fly' ? 'walk' : 'fly');
      if (e.code === 'KeyC' && !e.repeat) setMode(v.mode === 'free' ? 'walk' : 'free');
      if (e.code === 'KeyT' && !e.repeat) {
        setTime(TIMES[(TIMES.indexOf(state.time) + 1) % TIMES.length] ?? 'day');
      }
    };
    const up = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const blur = () => {
      keys.clear();
    };
    const pointerDown = (e: PointerEvent) => {
      motion.dragging = true;
      dom.setPointerCapture(e.pointerId);
    };
    const pointerUp = (e: PointerEvent) => {
      motion.dragging = false;
      if (dom.hasPointerCapture(e.pointerId)) dom.releasePointerCapture(e.pointerId);
    };
    const pointerMove = (e: PointerEvent) => {
      if (!motion.dragging) return;
      const v = state.view;
      v.yaw -= e.movementX * LOOK_SPEED;
      v.pitch = Math.max(-1.35, Math.min(1.2, v.pitch - e.movementY * LOOK_SPEED));
    };
    const wheel = (e: WheelEvent) => {
      const v = state.view;
      if (v.mode !== 'fly') return;
      v.flyHeight = Math.max(12, Math.min(40, v.flyHeight + Math.sign(e.deltaY) * 2));
      changed();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    dom.addEventListener('pointerdown', pointerDown);
    dom.addEventListener('pointerup', pointerUp);
    dom.addEventListener('pointermove', pointerMove);
    dom.addEventListener('wheel', wheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      dom.removeEventListener('pointerdown', pointerDown);
      dom.removeEventListener('pointerup', pointerUp);
      dom.removeEventListener('pointermove', pointerMove);
      dom.removeEventListener('wheel', wheel);
    };
  }, [dom]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const v = state.view;
    const keys = keysRef.current;
    const motion = motionRef.current;
    const k = (code: string) => pressed(keys, code);
    let forward = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    let strafe = k('KeyD') - k('KeyA');
    let turn = k('ArrowLeft') - k('ArrowRight');
    let run = keys.has('ShiftLeft') || keys.has('ShiftRight');

    // A planned trip steers instead of the keys.
    if (trip.stops) {
      const target = trip.stops[trip.at];
      if (!target) {
        trip.stops = null;
      } else {
        if (target.mode !== v.mode && v.mode !== 'free') setMode(target.mode);
        if (target.flyHeight !== undefined) v.flyHeight = target.flyHeight;
        const dx = target.x - v.x;
        const dz = target.z - v.z;
        const want = Math.atan2(-dx, -dz);
        const diff = wrapAngle(want - v.yaw);
        turn = Math.max(-1, Math.min(1, diff * 3));
        forward = Math.abs(diff) < 1.2 ? 1 : 0.3;
        strafe = 0;
        run = target.run === true;
        if (Math.hypot(dx, dz) < (v.mode === 'fly' ? 12 : 3)) trip.at++;
        v.pitch += ((v.mode === 'fly' ? -0.35 : -0.05) - v.pitch) * (1 - Math.exp(-dt * 2));
      }
    }

    const yawBefore = v.yaw;
    v.yaw += turn * 1.8 * dt;
    const speed = SPEED[v.mode][run ? 1 : 0] * dt;
    const fx = -Math.sin(v.yaw);
    const fz = -Math.cos(v.yaw);
    const rx = Math.cos(v.yaw);
    const rz = -Math.sin(v.yaw);
    let mx = (fx * forward + rx * strafe) * speed;
    let mz = (fz * forward + rz * strafe) * speed;
    const len = Math.hypot(forward, strafe);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }

    if (v.mode === 'free') {
      const cp = Math.cos(v.pitch);
      v.x += mx * cp;
      v.z += mz * cp;
      v.y += (Math.sin(v.pitch) * forward + (k('KeyE') - k('KeyQ'))) * speed;
      v.air = Math.min(1, v.air + dt / TAKE_OFF);
    } else {
      // Stuck inside a trunk (after a jump of the camera)? Then let it out.
      const onFoot = v.mode === 'walk' && v.air < 0.5 && !hitsTrunk(v.x, v.z);
      if (canGo(v.x + mx, v.z + mz, onFoot)) {
        v.x += mx;
        v.z += mz;
      } else if (canGo(v.x + mx, v.z, onFoot)) {
        v.x += mx;
      } else if (canGo(v.x, v.z + mz, onFoot)) {
        v.z += mz;
      }
      const toAir = v.mode === 'fly' ? 1 : 0;
      v.air += Math.sign(toAir - v.air) * Math.min(Math.abs(toAir - v.air), dt / TAKE_OFF);
      const walkY = Math.max(kit.heightAt(v.x, v.z), WATER_Y - 0.4) + EYE;
      const flyY = Math.max(
        flightGround(v.x, v.z, fx, fz) + v.flyHeight,
        flightCanopy(v.x, v.z, fx, fz) + 9,
      );
      const s = v.air * v.air * (3 - 2 * v.air);
      const wantY = walkY + (flyY - walkY) * s;
      const follow = v.air > 0 && v.air < 1 ? 1 : v.mode === 'fly' ? 1.6 : 14;
      v.y += (wantY - v.y) * (1 - Math.exp(-dt * follow));
      // Never under the ground.
      v.y = Math.max(v.y, kit.heightAt(v.x, v.z) + 0.6);
    }

    // A slight bank in flight turns.
    motion.yawRate += ((v.yaw - yawBefore) / Math.max(dt, 1e-3) - motion.yawRate) * 0.1;
    const wantRoll = v.mode === 'fly' ? Math.max(-0.2, Math.min(0.2, motion.yawRate * 0.12)) : 0;
    v.roll += (wantRoll - v.roll) * (1 - Math.exp(-dt * 3));

    camera.position.set(v.x, v.y, v.z);
    camera.rotation.set(v.pitch, v.yaw, v.roll, 'YXZ');
  });

  return null;
}
