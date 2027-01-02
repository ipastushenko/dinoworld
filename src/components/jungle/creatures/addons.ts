import {
  REGION,
  type Claw,
  type CreatureDesc,
  type Shape,
  type TubePoint,
  type V3,
} from './species';

/**
 * What makes a body one species and not another: horns, a frill, plates and spikes along the
 * back, a sail, a crest, knobs of armour, a club on the tail, a dome on the head, feathers.
 * Each is given in the reshaped animal's own metres: places are offsets from a joint, or spots
 * on the back found from the body itself. Horns, spikes and the club's knobs are ivory (like
 * teeth and claws); frills, plates, sails and crests take the crest colour.
 */

export interface Extra {
  shapes: Shape[];
  claws: Claw[];
}

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const tp = (at: V3, r: number, bone: string): TubePoint => ({ at, r, bone });
const flipX = (a: V3): V3 => [-a[0], a[1], a[2]];
const sideName = (bone: string) => (bone.endsWith('L') ? `${bone.slice(0, -1)}R` : bone);

export function joint(d: CreatureDesc, name: string): V3 {
  const j = d.joints.find((q) => q.name === name);
  if (!j) throw new Error(`${d.id}: no joint ${name}`);
  return j.at;
}

/** The bones along the middle of the body, nose to tail: where the back is. */
function midBones(d: CreatureDesc): string[] {
  const g = d.gait;
  return [g.head, ...[...g.neck].reverse(), ...[...g.spine].reverse(), ...g.tail].filter(
    (b, i, a) => a.indexOf(b) === i,
  );
}

/** The nearest middle bone to a place along the body. */
export function boneAt(d: CreatureDesc, z: number): string {
  let best = d.gait.spine[0] ?? 'pelvis';
  let dist = Infinity;
  for (const b of midBones(d)) {
    const at = joint(d, b);
    const dz = Math.abs(at[2] - z);
    if (dz < dist) {
      dist = dz;
      best = b;
    }
  }
  return best;
}

/** The top of the body (the skin on the back's middle line) at a place along the body. */
export function backAt(d: CreatureDesc, z: number): V3 {
  let top = -Infinity;
  for (const s of d.shapes) {
    if (s.kind !== 'tube') continue;
    const sy = s.scale?.[1] ?? 1;
    for (let i = 0; i + 1 < s.pts.length; i++) {
      const a = s.pts[i];
      const b = s.pts[i + 1];
      if (!a || !b || Math.abs(a.at[0]) > 0.01 || Math.abs(b.at[0]) > 0.01) continue;
      const lo = Math.min(a.at[2], b.at[2]);
      const hi = Math.max(a.at[2], b.at[2]);
      if (z < lo || z > hi || hi - lo < 1e-6) continue;
      const t = (z - a.at[2]) / (b.at[2] - a.at[2]);
      const y = a.at[1] + (b.at[1] - a.at[1]) * t + (a.r + (b.r - a.r) * t) * sy;
      top = Math.max(top, y);
    }
  }
  if (!Number.isFinite(top)) top = joint(d, boneAt(d, z))[1];
  return [0, top, z];
}

/** A horn (or a pair, mirrored): a fleshy base from the skin, then an ivory point. */
export function horn(
  d: CreatureDesc,
  bone: string,
  base: V3,
  dir: V3,
  len: number,
  r: number,
  pair = false,
): Extra {
  const out: Extra = { shapes: [], claws: [] };
  const one = (b: V3, dv: V3, bn: string) => {
    const at = add(joint(d, bn), b);
    const n = norm(dv);
    const mid = add(at, n, len * 0.45);
    out.shapes.push({
      kind: 'tube',
      blend: r * 0.5,
      region: REGION.crest,
      pts: [tp(at, r, bn), tp(mid, r * 0.62, bn)],
    });
    out.claws.push({ bone: bn, from: add(at, n, len * 0.3), to: add(at, n, len), r: r * 0.6 });
  };
  one(base, dir, bone);
  if (pair) one(flipX(base), flipX(dir), sideName(bone));
  return out;
}

/** A frill: a fan of skin from the back of the head, rising up and back, a rim of knobs. */
export function frill(
  d: CreatureDesc,
  bone: string,
  centre: V3,
  width: number,
  height: number,
  opts: { tilt?: number; thick?: number; rimSpikes?: number; spikeLen?: number } = {},
): Extra {
  const c = add(joint(d, bone), centre);
  const tilt = opts.tilt ?? 0.7;
  const n = 10;
  const rim: V3[] = [];
  for (let k = 0; k <= n; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / n;
    const x = Math.sin(a) * width;
    const up = Math.cos(a) * height;
    rim.push([
      c[0] + x,
      c[1] + up * Math.cos(tilt),
      c[2] - up * Math.sin(tilt) - Math.abs(x) * 0.15,
    ]);
  }
  const half = opts.thick ?? width * 0.05;
  const out: Extra = { shapes: [], claws: [] };
  for (let k = 0; k < n; k++) {
    const a = rim[k];
    const b = rim[k + 1];
    if (!a || !b) continue;
    out.shapes.push({
      kind: 'sheet',
      half,
      blend: half,
      region: REGION.crest,
      tri: [tp(c, 0, bone), tp(a, 0, bone), tp(b, 0, bone)],
    });
  }
  // A rounded rim, and spikes on it for the spiky ones.
  out.shapes.push({
    kind: 'tube',
    blend: half,
    region: REGION.crest,
    pts: rim.map((q) => tp(q, half * 1.6, bone)),
  });
  const spikes = opts.rimSpikes ?? 0;
  for (let k = 0; k < spikes; k++) {
    const t = spikes === 1 ? 0.5 : k / (spikes - 1);
    const q = rim[Math.round(t * n)];
    if (!q) continue;
    const out1 = norm([q[0] - c[0], q[1] - c[1], q[2] - c[2]]);
    out.claws.push({
      bone,
      from: q,
      to: add(q, out1, opts.spikeLen ?? height * 0.35),
      r: half * 2.2,
    });
  }
  return out;
}

/** Spots along the back from z0 to z1 (n of them), lifted a little into the skin. */
function backLine(
  d: CreatureDesc,
  z0: number,
  z1: number,
  n: number,
  sink: number,
): { at: V3; bone: string }[] {
  const out: { at: V3; bone: string }[] = [];
  for (let k = 0; k < n; k++) {
    const z = n === 1 ? (z0 + z1) / 2 : z0 + ((z1 - z0) * k) / (n - 1);
    const b = backAt(d, z);
    out.push({ at: [0, b[1] - sink, z], bone: boneAt(d, z) });
  }
  return out;
}

/** Plates standing up along the back (a stegosaurus): kites of skin, two rows staggered. */
export function plates(
  d: CreatureDesc,
  z0: number,
  z1: number,
  n: number,
  height: (t: number) => number,
  opts: { rows?: 1 | 2; spread?: number; len?: number } = {},
): Extra {
  const out: Extra = { shapes: [], claws: [] };
  const line = backLine(d, z0, z1, n, 0.05);
  line.forEach(({ at, bone }, k) => {
    const t = n === 1 ? 0.5 : k / (n - 1);
    const h = height(t);
    const len = opts.len ?? h * 0.8;
    const sideX = opts.rows === 2 ? (k % 2 ? 1 : -1) * (opts.spread ?? h * 0.12) : 0;
    const b: V3 = [at[0] + sideX, at[1], at[2]];
    const tip: V3 = [b[0] + sideX * 0.6, b[1] + h, b[2] - len * 0.2];
    const front: V3 = [b[0], b[1] + h * 0.15, b[2] + len / 2];
    const back: V3 = [b[0], b[1] + h * 0.15, b[2] - len / 2];
    const half = Math.max(0.01, h * 0.04);
    for (const tri of [
      [b, front, tip],
      [b, tip, back],
    ] as const)
      out.shapes.push({
        kind: 'sheet',
        half,
        blend: half,
        region: REGION.crest,
        tri: [tp(tri[0], 0, bone), tp(tri[1], 0, bone), tp(tri[2], 0, bone)],
      });
  });
  return out;
}

/** A row of ivory spikes: on the back (up), on the sides (out), or along the tail's end. */
export function spikes(
  d: CreatureDesc,
  z0: number,
  z1: number,
  n: number,
  len: (t: number) => number,
  opts: { dir?: V3; side?: number; r?: number; sink?: number } = {},
): Extra {
  const out: Extra = { shapes: [], claws: [] };
  const line = backLine(d, z0, z1, n, opts.sink ?? 0.04);
  line.forEach(({ at, bone }, k) => {
    const t = n === 1 ? 0.5 : k / (n - 1);
    const l = len(t);
    const r = opts.r ?? l * 0.18;
    const dir = norm(opts.dir ?? [0, 1, -0.25]);
    const sx = opts.side ?? 0;
    if (sx === 0) {
      out.claws.push({ bone, from: at, to: add(at, dir, l), r });
      return;
    }
    // A pair on the sides, set down from the back by `side` metres.
    for (const s of [1, -1]) {
      const from: V3 = [s * sx, at[1] - sx * 0.35, at[2]];
      const dv: V3 = [s * Math.abs(dir[0] || 0.8), dir[1], dir[2]];
      out.claws.push({ bone, from, to: add(from, norm(dv), l), r });
    }
  });
  return out;
}

/** A sail along the back (spinosaurus, ouranosaurus): skin on spines, highest in the middle. */
export function sail(d: CreatureDesc, z0: number, z1: number, height: number, n = 9): Extra {
  const out: Extra = { shapes: [], claws: [] };
  const line = backLine(d, z0, z1, n, 0.1);
  const tops = line.map(({ at }, k) => {
    const t = k / (n - 1);
    const h = height * Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.8;
    return [at[0], at[1] + h, at[2] - h * 0.05] as V3;
  });
  const half = Math.max(0.015, height * 0.025);
  for (let k = 0; k + 1 < n; k++) {
    const a = line[k];
    const b = line[k + 1];
    const ta = tops[k];
    const tb = tops[k + 1];
    if (!a || !b || !ta || !tb) continue;
    for (const tri of [
      [a.at, b.at, tb],
      [a.at, tb, ta],
    ] as const)
      out.shapes.push({
        kind: 'sheet',
        half,
        blend: half,
        region: REGION.crest,
        tri: [tp(tri[0], 0, a.bone), tp(tri[1], 0, b.bone), tp(tri[2], 0, a.bone)],
      });
  }
  // The spines' rounded top edge.
  out.shapes.push({
    kind: 'tube',
    blend: half,
    region: REGION.crest,
    pts: tops.map((q, k) => tp(q, half * 1.5, line[k]?.bone ?? 'pelvis')),
  });
  return out;
}

/** A crest: a tube of the crest colour through points given from a joint (pairs mirrored). */
export function crest(
  d: CreatureDesc,
  bone: string,
  pts: readonly (readonly [number, number, number, number])[],
  pair = false,
): Extra {
  const one = (sx: number, bn: string): Shape => ({
    kind: 'tube',
    blend: (pts[0]?.[3] ?? 0.1) * 0.5,
    region: REGION.crest,
    pts: pts.map(([x, y, z, r]) => tp(add(joint(d, bn), [x * sx, y, z]), r, bn)),
  });
  return { shapes: pair ? [one(1, bone), one(-1, sideName(bone))] : [one(1, bone)], claws: [] };
}

/** A sheet crest standing on the head (dilophosaurus' twin crests, a pterosaur's sail). */
export function fin(
  d: CreatureDesc,
  bone: string,
  a: V3,
  b: V3,
  tip: V3,
  half: number,
  pair = false,
): Extra {
  const one = (sx: number, bn: string): Shape => {
    const j = joint(d, bn);
    return {
      kind: 'sheet',
      half,
      blend: half,
      region: REGION.crest,
      tri: [
        tp(add(j, [a[0] * sx, a[1], a[2]]), 0, bn),
        tp(add(j, [b[0] * sx, b[1], b[2]]), 0, bn),
        tp(add(j, [tip[0] * sx, tip[1], tip[2]]), 0, bn),
      ],
    };
  };
  return { shapes: pair ? [one(1, bone), one(-1, sideName(bone))] : [one(1, bone)], claws: [] };
}

/**
 * A swimmer's flipper, on both sides: a long, flat, tapering paddle along the limb's bones (the
 * sea reptiles'). `chain` is the limb from its root joint out (shoulder, elbow, wrist, hand…);
 * the paddle runs along it `reach` times as far, swept back by `sweep` (z per x), at the
 * limb's own height (`y` is not used: kept for callers), `chord` wide at its broadest (fractions of its length), `half` thick. Skin, not
 * membrane: it is as solid as the body.
 */
export function flipper(
  d: CreatureDesc,
  chain: readonly string[],
  o: { reach: number; sweep: number; chord: number; y: number; half: number; droop?: number },
): Extra {
  const root = joint(d, chain[0] ?? '');
  const tip = joint(d, chain[chain.length - 1] ?? '');
  const len = Math.hypot(tip[0] - root[0], tip[2] - root[2]) * o.reach;
  // Stations out along the paddle: where (0..1), its width, the bone that carries it.
  const widths = [0.75, 1, 0.8, 0.45, 0];
  const at = [0, 0.25, 0.55, 0.8, 1];
  const shapes: Shape[] = [];
  for (const sx of [1, -1]) {
    const bone = (t: number) => {
      const name = chain[Math.min(chain.length - 1, Math.round(t * (chain.length - 1)))] ?? '';
      return sx > 0 ? name : sideName(name);
    };
    const edge = (i: number, lead: number): TubePoint => {
      const t = at[i] ?? 0;
      const x = root[0] + len * t;
      const z = root[2] - o.sweep * len * t * t + lead * (widths[i] ?? 0) * o.chord * len * 0.5;
      // Along the limb's own height, so its bones (not the body's) carry the skin.
      const y = root[1] + (tip[1] - root[1]) * t - (o.droop ?? 0) * len * t;
      return tp([x * sx, y, z], 0, bone(t));
    };
    for (let i = 0; i + 1 < at.length; i++) {
      const sheet = (a: TubePoint, b: TubePoint, c: TubePoint): Shape => ({
        kind: 'sheet',
        half: o.half,
        blend: o.half * 1.5,
        region: REGION.skin,
        tri: [a, b, c],
      });
      shapes.push(sheet(edge(i, 1), edge(i, -1), edge(i + 1, -1)));
      if ((widths[i + 1] ?? 0) > 0) shapes.push(sheet(edge(i, 1), edge(i + 1, -1), edge(i + 1, 1)));
    }
  }
  return { shapes, claws: [] };
}

/** Knobs of armour in rows over the back (ankylosaurs, crocodiles): little domes. */
export function knobs(
  d: CreatureDesc,
  z0: number,
  z1: number,
  n: number,
  rows: readonly number[],
  r: number,
  ivory = false,
): Extra {
  const out: Extra = { shapes: [], claws: [] };
  const line = backLine(d, z0, z1, n, r * 0.4);
  for (const { at, bone } of line) {
    for (const x of rows) {
      // Rows away from the middle sit lower, round the body.
      const b: V3 = [x, at[1] - x * x * 0.35, at[2]];
      if (ivory) out.claws.push({ bone, from: b, to: add(b, [x * 0.3, 1, 0], r * 1.2), r });
      else
        out.shapes.push({
          kind: 'tube',
          blend: r * 0.4,
          region: REGION.crest,
          pts: [tp(b, r, bone), tp(add(b, [0, r * 0.25, -r * 0.4]), r * 0.8, bone)],
        });
    }
  }
  return out;
}

/** A club at the tail's end (ankylosaurus): a heavy lump with knobs either side. */
export function club(d: CreatureDesc, bone: string, r: number): Extra {
  const at = joint(d, bone);
  const out: Extra = {
    shapes: [
      {
        kind: 'tube',
        blend: r * 0.5,
        scale: [1.3, 0.75, 1],
        region: REGION.crest,
        pts: [
          tp(add(at, [0, 0, r * 0.4]), r * 0.8, bone),
          tp(add(at, [0, 0, -r * 0.6]), r, bone),
          tp(add(at, [0, 0, -r * 1.3]), r * 0.6, bone),
        ],
      },
    ],
    claws: [],
  };
  for (const s of [1, -1])
    out.claws.push({
      bone,
      from: add(at, [s * r * 0.9, 0, -r * 0.5]),
      to: add(at, [s * r * 1.4, 0, -r * 0.6]),
      r: r * 0.35,
    });
  return out;
}

/** A thick dome on top of the head (pachycephalosaurus), ringed with little knobs. */
export function dome(d: CreatureDesc, bone: string, centre: V3, r: number): Extra {
  const c = add(joint(d, bone), centre);
  const out: Extra = {
    shapes: [
      {
        kind: 'tube',
        blend: r * 0.4,
        region: REGION.crest,
        pts: [
          tp(add(c, [0, -r * 0.3, r * 0.2]), r, bone),
          tp(add(c, [0, 0, -r * 0.2]), r * 0.9, bone),
        ],
      },
    ],
    claws: [],
  };
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const q = add(c, [Math.cos(a) * r * 0.95, -r * 0.45, Math.sin(a) * r * 0.95]);
    out.claws.push({
      bone,
      from: q,
      to: add(q, [Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4], r * 0.3),
      r: r * 0.12,
    });
  }
  return out;
}

/** Feathers: a fan of long thin sheets from a bone (on the arms, the tail's end, the head). */
export function feathers(
  d: CreatureDesc,
  bone: string,
  from: V3,
  to: V3,
  n: number,
  len: number,
  dir: V3,
  pair = false,
): Extra {
  const out: Extra = { shapes: [], claws: [] };
  const one = (sx: number, bn: string) => {
    const j = joint(d, bn);
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? 0.5 : k / (n - 1);
      const base: V3 = add(j, [
        (from[0] + (to[0] - from[0]) * t) * sx,
        from[1] + (to[1] - from[1]) * t,
        from[2] + (to[2] - from[2]) * t,
      ]);
      const dv = norm([dir[0] * sx, dir[1], dir[2] - t * 0.2]);
      const l = len * (0.75 + 0.25 * Math.sin(Math.PI * t));
      const tip = add(base, dv, l);
      const w = len * 0.3;
      out.shapes.push({
        kind: 'sheet',
        half: Math.max(0.006, len * 0.05),
        blend: len * 0.06,
        region: REGION.crest,
        tri: [tp(add(base, [0, 0, w]), 0, bn), tp(add(base, [0, 0, -w]), 0, bn), tp(tip, 0, bn)],
      });
    }
  };
  one(1, bone);
  if (pair) one(-1, sideName(bone));
  return out;
}

/** A mane of soft feathers along the back and neck, standing up and back (feathered hunters). */
export function mane(
  d: CreatureDesc,
  z0: number,
  z1: number,
  n: number,
  len: (t: number) => number,
): Extra {
  const out: Extra = { shapes: [], claws: [] };
  backLine(d, z0, z1, n, 0.02).forEach(({ at, bone }, k) => {
    const t = n === 1 ? 0.5 : k / (n - 1);
    const l = len(t);
    for (const sx of [-0.35, 0.35]) {
      const base: V3 = [at[0] + sx * l * 0.3, at[1] - l * 0.05, at[2]];
      const tip: V3 = [base[0] + sx * l * 0.5, base[1] + l * 0.75, base[2] - l * 0.75];
      out.shapes.push({
        kind: 'sheet',
        half: Math.max(0.006, l * 0.06),
        blend: l * 0.08,
        region: REGION.crest,
        tri: [
          tp(add(base, [0, 0, l * 0.22]), 0, bone),
          tp(add(base, [0, 0, -l * 0.22]), 0, bone),
          tp(tip, 0, bone),
        ],
      });
    }
  });
  return out;
}

/** Joins extras into the body. */
export function withExtras(d: CreatureDesc, ...extras: Extra[]): CreatureDesc {
  return {
    ...d,
    shapes: [...d.shapes, ...extras.flatMap((e) => e.shapes)],
    claws: [...d.claws, ...extras.flatMap((e) => e.claws)],
  };
}
