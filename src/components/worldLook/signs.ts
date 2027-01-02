import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';

import { patchLight } from '@/components/jungle/jungleLight';
import { canvasFont } from '@/components/three/sprites';
import { warmLater } from '@/components/three/warmList';

/**
 * Carved wooden signs: small boards with their pictures painted on, all of a place's signs in
 * one shape over one atlas (one draw), lit by the world's light like the wood round them
 * (instead of a floating emoji sprite per sign).
 */

export interface SignSpot {
  /** The board's middle. */
  at: Vector3;
  /** Turned about y: the painted face looks along (sin, 0, cos) of this. */
  turn: number;
  /** Width, height and thickness, metres. */
  w: number;
  h: number;
  d: number;
  /** The picture (an emoji, painted as if by hand). */
  icon: string;
  /** Painted on both faces (a board seen from either side). */
  both?: boolean;
}

/** Pixels of an atlas cell. */
const CELL = 128;

/** Draws the atlas: a plain wood cell first, then a painted board for each picture. */
function paint(ctx: CanvasRenderingContext2D, icons: readonly string[], cols: number): void {
  const cell = (i: number) => [(i % cols) * CELL, Math.floor(i / cols) * CELL] as const;
  const wood = (x: number, y: number) => {
    ctx.fillStyle = '#a57c50';
    ctx.fillRect(x, y, CELL, CELL);
    // Grain: a few darker wavy lines.
    ctx.strokeStyle = 'rgba(70,45,20,0.28)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      const gy = y + 12 + k * 21;
      ctx.moveTo(x, gy);
      ctx.bezierCurveTo(x + 40, gy - 5, x + 80, gy + 6, x + CELL, gy - 2);
      ctx.stroke();
    }
  };
  const [wx, wy] = cell(0);
  wood(wx, wy);
  icons.forEach((icon, i) => {
    const [x, y] = cell(i + 1);
    wood(x, y);
    // A carved frame round the painted face.
    ctx.strokeStyle = 'rgba(60,36,16,0.75)';
    ctx.lineWidth = 7;
    ctx.strokeRect(x + 7, y + 7, CELL - 14, CELL - 14);
    ctx.fillStyle = 'rgba(236,222,186,0.9)';
    ctx.fillRect(x + 12, y + 12, CELL - 24, CELL - 24);
    // The picture, with a painted dark edge.
    ctx.font = canvasFont('78px');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(50,30,10,0.85)';
    ctx.shadowBlur = 3;
    ctx.fillText(icon, x + CELL / 2, y + CELL / 2 + 5);
    ctx.shadowBlur = 0;
  });
}

/** One box per sign: the painted cell on its face (both faces if asked), wood on the rest. */
function boards(spots: readonly SignSpot[], icons: readonly string[], cols: number, rows: number) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const uvOf = (i: number) => {
    const u0 = ((i % cols) * CELL + 2) / (cols * CELL);
    const u1 = ((i % cols) * CELL + CELL - 2) / (cols * CELL);
    const v1 = 1 - (Math.floor(i / cols) * CELL + 2) / (rows * CELL);
    const v0 = 1 - (Math.floor(i / cols) * CELL + CELL - 2) / (rows * CELL);
    return [u0, v0, u1, v1] as const;
  };
  const p = new Vector3();
  for (const s of spots) {
    const c = Math.cos(s.turn);
    const sn = Math.sin(s.turn);
    const ax = new Vector3(c, 0, -sn);
    const ay = new Vector3(0, 1, 0);
    const az = new Vector3(sn, 0, c);
    const painted = uvOf(icons.indexOf(s.icon) + 1);
    const plain = uvOf(0);
    // Each face: its normal axis, the two axes across it, and its half sizes.
    const faces: [Vector3, Vector3, Vector3, number, number, number, boolean][] = [
      [az, ax, ay, s.d / 2, s.w / 2, s.h / 2, true],
      [az.clone().negate(), ax.clone().negate(), ay, s.d / 2, s.w / 2, s.h / 2, s.both ?? false],
      [ax, az.clone().negate(), ay, s.w / 2, s.d / 2, s.h / 2, false],
      [ax.clone().negate(), az, ay, s.w / 2, s.d / 2, s.h / 2, false],
      [ay, ax, az.clone().negate(), s.h / 2, s.w / 2, s.d / 2, false],
      [ay.clone().negate(), ax, az, s.h / 2, s.w / 2, s.d / 2, false],
    ];
    for (const [n, u, v, dn, du, dv, face] of faces) {
      const [u0, v0, u1, v1] = face ? painted : plain;
      const base = pos.length / 3;
      for (const [su, sv, tu, tv] of [
        [-1, -1, u0, v0],
        [1, -1, u1, v0],
        [1, 1, u1, v1],
        [-1, 1, u0, v1],
      ] as const) {
        p.copy(s.at)
          .addScaledVector(n, dn)
          .addScaledVector(u, su * du)
          .addScaledVector(v, sv * dv);
        pos.push(p.x, p.y, p.z);
        nor.push(n.x, n.y, n.z);
        uv.push(tu, tv);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** All of a place's signs as one mesh; dispose() frees its shape, atlas and material. */
export function signMesh(spots: readonly SignSpot[]): Mesh {
  const icons = [...new Set(spots.map((s) => s.icon))];
  const cols = Math.ceil(Math.sqrt(icons.length + 1));
  const rows = Math.ceil((icons.length + 1) / cols);
  const canvas = document.createElement('canvas');
  canvas.width = cols * CELL;
  canvas.height = rows * CELL;
  const ctx = canvas.getContext('2d');
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const draw = () => {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    paint(ctx, icons, cols);
    map.needsUpdate = true;
  };
  draw();
  // Painted again once the emoji font has come (a first picture may miss it).
  if (typeof document !== 'undefined' && 'fonts' in document)
    void document.fonts
      .load(canvasFont('40px'), icons.join(''))
      .catch(() => [])
      .then(draw);
  const material = new MeshLambertMaterial({ map });
  material.onBeforeCompile = (shader) => {
    patchLight(shader, { canopy: false });
  };
  material.customProgramCacheKey = () => 'carved-signs';
  warmLater(material);
  const mesh = new Mesh(boards(spots, icons, cols, rows), material);
  mesh.name = 'signs';
  mesh.castShadow = true;
  const free = () => {
    mesh.geometry.dispose();
    map.dispose();
    material.dispose();
  };
  mesh.userData.dispose = free;
  return mesh;
}
