import type { Claw, CreatureDesc, Eye, Joint, Shape, TeethRow, TubePoint, V3 } from './species';

/**
 * A lab's new kind as a real body: the first species' body up to its neck, with the second
 * species' head (its skull, jaw, crest, horns, eyes and teeth) set on that neck, made bigger or
 * smaller by how thick the two necks are where the head sits. Everything else (the legs, the
 * gait, the colours by place) is the first species'. Baked like any body (bake.ts), in a worker.
 */

/** The head's joint and every joint below it. */
function headSet(d: CreatureDesc): Set<string> {
  const out = new Set<string>([d.gait.head]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const j of d.joints)
      if (j.parent !== null && out.has(j.parent) && !out.has(j.name)) {
        out.add(j.name);
        grew = true;
      }
  }
  return out;
}

const jointAt = (d: CreatureDesc, name: string): V3 =>
  d.joints.find((j) => j.name === name)?.at ?? [0, 0, 0];

/** The nearest joint to a point (which bone a mouth's cut belongs to). */
function nearestJoint(d: CreatureDesc, p: V3): string {
  let best = '';
  let bestD = Infinity;
  for (const j of d.joints) {
    const dd = (j.at[0] - p[0]) ** 2 + (j.at[1] - p[1]) ** 2 + (j.at[2] - p[2]) ** 2;
    if (dd < bestD) {
      bestD = dd;
      best = j.name;
    }
  }
  return best;
}

/** How thick the neck is where the head sits: the skin's radius nearest the head's joint. */
function neckRadius(d: CreatureDesc, head: Set<string>): number {
  const h = jointAt(d, d.gait.head);
  let best = 0;
  let bestD = Infinity;
  for (const s of d.shapes) {
    if (s.kind !== 'tube') continue;
    for (const p of s.pts) {
      if (head.has(p.bone)) continue;
      const dd = Math.hypot(p.at[0] - h[0], p.at[1] - h[1], p.at[2] - h[2]);
      if (dd < bestD) {
        bestD = dd;
        best = p.r;
      }
    }
  }
  return best > 0 ? best : d.thickRef;
}

const allOn = (pts: readonly TubePoint[], set: Set<string>) => pts.every((p) => set.has(p.bone));

/** The species' own head parts taken off (the neck's shapes stay whole). */
function withoutHead(a: CreatureDesc, head: Set<string>) {
  const below = (name: string) => head.has(name) && name !== a.gait.head;
  const shapes = a.shapes.filter((s) => {
    if (s.kind === 'tube') return !allOn(s.pts, head);
    if (s.kind === 'sheet') return !allOn(s.tri, head);
    return !head.has(nearestJoint(a, s.at));
  });
  return {
    joints: a.joints.filter((j) => !below(j.name)),
    shapes,
    eyes: a.eyes.filter((e) => !head.has(e.bone)),
    teeth: a.teeth.filter((t) => !head.has(t.bone)),
    claws: a.claws.filter((c) => !head.has(c.bone)),
  };
}

export function hybridDesc(a: CreatureDesc, b: CreatureDesc): CreatureDesc {
  const headA = headSet(a);
  const headB = headSet(b);
  const hA = jointAt(a, a.gait.head);
  const hB = jointAt(b, b.gait.head);
  // By the necks' thickness, but softened: a small head stays big enough to know it (cartoon).
  const k = Math.min(2.5, Math.max(0.4, (neckRadius(a, headA) / neckRadius(b, headB)) ** 0.75));
  const at = (p: V3): V3 => [
    hA[0] + (p[0] - hB[0]) * k,
    hA[1] + (p[1] - hB[1]) * k,
    hA[2] + (p[2] - hB[2]) * k,
  ];
  // B's head joint becomes A's; the joints below it keep their names with a mark.
  const name = (n: string) => (n === b.gait.head ? a.gait.head : `x:${n}`);
  const point = (p: TubePoint): TubePoint => ({ at: at(p.at), r: p.r * k, bone: name(p.bone) });

  const kept = withoutHead(a, headA);
  const joints: Joint[] = [
    ...kept.joints,
    ...b.joints
      .filter((j) => headB.has(j.name) && j.name !== b.gait.head)
      .map((j) => ({ name: name(j.name), parent: j.parent && name(j.parent), at: at(j.at) })),
  ];
  const shapes: Shape[] = [...kept.shapes];
  for (const s of b.shapes) {
    if (s.kind === 'tube' && allOn(s.pts, headB)) {
      shapes.push({
        ...s,
        pts: s.pts.map(point),
        ...(s.scale ? { scale: s.scale } : {}),
      });
    } else if (s.kind === 'sheet' && allOn(s.tri, headB)) {
      shapes.push({
        ...s,
        tri: [point(s.tri[0]), point(s.tri[1]), point(s.tri[2])],
        half: s.half * k,
      });
    } else if (s.kind === 'cut' && headB.has(nearestJoint(b, s.at))) {
      shapes.push({
        ...s,
        at: at(s.at),
        half: [s.half[0] * k, s.half[1] * k, s.half[2] * k],
        blend: s.blend * k,
      });
    }
  }
  const eyes: Eye[] = [
    ...kept.eyes,
    ...b.eyes
      .filter((e) => headB.has(e.bone))
      .map((e) => ({ ...e, bone: name(e.bone), at: at(e.at), r: e.r * k })),
  ];
  const teeth: TeethRow[] = [
    ...kept.teeth,
    ...b.teeth
      .filter((t) => headB.has(t.bone))
      .map((t) => {
        const from = at([0, t.y, t.z0]);
        const to = at([0, t.y, t.z1]);
        return {
          ...t,
          bone: name(t.bone),
          y: from[1],
          z0: from[2],
          z1: to[2],
          length: t.length * k,
          radius: t.radius * k,
        };
      }),
  ];
  const claws: Claw[] = [
    ...kept.claws,
    ...b.claws
      .filter((c) => headB.has(c.bone))
      .map((c) => ({ ...c, bone: name(c.bone), from: at(c.from), to: at(c.to), r: c.r * k })),
  ];
  const mapped = (n: string) => (headB.has(n) ? name(n) : null);
  // A head without a jaw of its own opens nothing: the head bone stands in for it.
  const jaw = mapped(b.gait.jaw) ?? a.gait.head;
  return {
    ...a,
    id: `hybrid-${a.id}-${b.id}`,
    ...(b.headAccent ? { headAccent: true } : {}),
    joints,
    shapes,
    eyes,
    teeth,
    claws,
    gait: {
      ...a.gait,
      jaw,
      jawOpen: b.gait.jawOpen,
      brows: b.gait.brows.map(mapped).filter((n): n is string => n !== null),
    },
  };
}
