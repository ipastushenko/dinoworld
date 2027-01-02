import {
  club,
  crest,
  dome,
  fin,
  frill,
  horn,
  joint,
  knobs,
  plates,
  sail,
  spikes,
  type Extra,
} from '../addons';
import { diplodocus, trex, type CreatureDesc } from '../species';
import type { Warp } from '../warp';

import { eyeOf } from './eye';
import { make, paints, type Paint } from './make';

/**
 * The plant-eaters with beaks: the horned ones and the armoured ones, the plated stegosaurs (all
 * on four legs, grown from the diplodocus with its neck and tail shortened and a big head), and
 * the duck-bills and their kin with the thick-headed pachycephalosaurus (on two legs, grown from
 * the T-rex with a beak and no teeth).
 */

type Paints = readonly [Paint, Paint, Paint];

interface Eater {
  length: number;
  shape?: Warp;
  extras?: (d: CreatureDesc, u: number) => Extra[];
  colors: Paints;
  detail?: number;
}

const merge = (a: Warp, b: Warp = {}): Warp => ({
  len: { ...a.len, ...b.len },
  thick: { ...a.thick, ...b.thick },
  pitch: { ...a.pitch, ...b.pitch },
});

/** On four legs: the diplodocus with a short low neck, a short tail and a big deep head. */
export const QUAD: Warp = {
  len: {
    '@neck': 0.2,
    head: 0.9,
    '@head': 2.2,
    '@tail': 0.42,
    '@front': 0.9,
    '@hind': 0.95,
    spine: 0.85,
    chest: 0.85,
  },
  thick: {
    '@head': [2.3, 2.6, 1.45],
    '@neck': 1.35,
    '@tail': 1.1,
    '@front': 1.05,
    '@hind': 1.05,
    pelvis: [0.92, 0.78, 1],
    spine: [0.95, 0.75, 1],
    chest: [0.92, 0.78, 1],
  },
  pitch: { neck1: -0.75, head: 0.55 },
};

/** Armoured: lower, much wider, short legs, a small head carried low. */
const ARMOUR: Warp = merge(QUAD, {
  len: { '@front': 0.62, '@hind': 0.66, '@head': 1.6, '@tail': 0.5 },
  thick: {
    '@head': [1.9, 1.5, 1.2],
    pelvis: [1.45, 0.72, 1],
    spine: [1.55, 0.7, 1],
    chest: [1.45, 0.72, 1],
    '@tail': [1.1, 0.8, 1],
    '@front': 1.2,
    '@hind': 1.25,
  },
  pitch: { neck1: -0.65, head: 0.5 },
});

/** Stegosaurs: high hips, short front legs, a small low head, a long tail. */
const PLATED: Warp = merge(QUAD, {
  len: { '@front': 0.62, '@hind': 1.05, '@head': 1.3, '@tail': 0.65, '@neck': 0.3 },
  thick: { '@head': [1.4, 1.3, 1.5], pelvis: [0.95, 0.95, 1], spine: [0.95, 0.9, 1] },
  pitch: { neck1: -1, head: 0.75, spine: -0.2 },
});

/** On two legs with a beak: the T-rex leaner, longer arms, a long horse-like head, no teeth. */
const BILL: Warp = {
  // (the arms half as long as before and stouter: they were thin stilts as long as the legs)
  len: { neck: 1.6, '@front': 1.55, '@tail': 1.15 },
  thick: {
    '@head': [0.75, 0.82, 1.25],
    neck: [0.75, 0.78, 1],
    pelvis: [0.9, 0.95, 1],
    spine: [0.92, 0.95, 1],
    chest: [0.88, 0.92, 1],
    '@tail': [0.85, 1.05, 1],
    '@front': 1.5,
  },
  pitch: { neck: 0.35, head: -0.2 },
};

/** Small and quick on two legs (hypsilophodon, leaellynasaura): slim, a long tail. */
const QUICK: Warp = merge(BILL, {
  len: { '@tail': 1.6, '@hind': 1.15, '@front': 1.8 },
  thick: {
    '@head': [0.7, 0.75, 0.9],
    pelvis: [0.7, 0.75, 1],
    spine: [0.68, 0.72, 1],
    chest: [0.68, 0.72, 1],
    '@tail': [0.62, 0.7, 1],
    '@hind': [0.75, 0.8, 0.9],
  },
});

function quad(id: string, plan: Warp, e: Eater): () => CreatureDesc {
  return () => {
    const d = make({
      id,
      base: diplodocus(),
      length: e.length,
      shape: merge(plan, e.shape),
      extras: (s) => e.extras?.(s, eyeOf(s)) ?? [],
      colors: paints(...e.colors),
      ...(e.detail ? { detail: e.detail } : {}),
    });
    // Beaks, not teeth (cheek teeth can't be seen).
    return { ...d, teeth: [] };
  };
}

function biped(id: string, plan: Warp, e: Eater): () => CreatureDesc {
  return () => {
    const d = make({
      id,
      base: trex(),
      length: e.length,
      shape: merge(plan, e.shape),
      extras: (s) => [beakTip(s, eyeOf(s) * 1.8), ...(e.extras?.(s, eyeOf(s) * 1.8) ?? [])],
      colors: paints(...e.colors),
      detail: e.detail ?? 1.1,
    });
    return { ...d, teeth: [] };
  };
}

/** The horny beak at the tip of a biped's snout. */
function beakTip(d: CreatureDesc, u: number): Extra {
  const tip = d.joints.find((j) => j.name === 'jaw')?.at ?? joint(d, 'head');
  const h = joint(d, 'head');
  const len = Math.max(1, tip[2] - h[2]);
  return crest(d, 'head', [
    [0, -0.25 * u, len + 2.1 * u, 0.42 * u],
    [0, -0.4 * u, len + 2.7 * u, 0.3 * u],
  ]);
}

/** A ceratopsian's beak (on the big four-legged head; in eyes of the head). */
function quadBeak(d: CreatureDesc, u: number): Extra {
  return crest(d, 'head', [
    [0, -0.6 * u, 4.9 * u, 0.55 * u],
    [0, -1.1 * u, 5.4 * u, 0.3 * u],
  ]);
}

const pc = (
  back: string,
  belly: string,
  pattern: string,
  kind: number,
  size: number,
  accent: string,
  iris = '#9a6a28',
): Paint => [back, belly, pattern, kind, size, accent, iris];

// ---------- horned ----------

const brow = (
  d: CreatureDesc,
  u: number,
  len: number,
  dir: [number, number, number] = [0.2, 0.55, 1],
) => horn(d, 'browL', [0, 0.1 * u, 0.2 * u], dir, len * u, 0.45 * u, true);
const nose = (
  d: CreatureDesc,
  u: number,
  len: number,
  dir: [number, number, number] = [0, 1, 0.4],
) => horn(d, 'head', [0, 0.6 * u, 4.3 * u], dir, len * u, 0.5 * u);

export const PLANT_EATERS: Record<string, () => CreatureDesc> = {
  triceratops: quad('triceratops', QUAD, {
    length: 9,
    extras: (d, u) => [
      frill(d, 'head', [0, 1.1 * u, 0.6 * u], 4.2 * u, 4.4 * u, {
        tilt: 0.45,
        thick: 0.35 * u,
        rimSpikes: 9,
        spikeLen: 0.7 * u,
      }),
      brow(d, u, 4),
      nose(d, u, 1.4, [0, 1, 0.45]),
      quadBeak(d, u),
    ],
    colors: [
      pc('#5f7a45', '#d8d4a6', '#3d5230', 3, 1.1, '#c8743a'),
      pc('#b48452', '#efdcb4', '#7a5432', 1, 0.9, '#d05a34', '#8a5a20'),
      pc('#6a6a70', '#cfc8ba', '#3c3c42', 3, 1, '#d08a3a', '#b08030'),
    ],
  }),
  styraco: quad('styraco', QUAD, {
    length: 5.5,
    extras: (d, u) => [
      frill(d, 'head', [0, 1.1 * u, 0.6 * u], 3.6 * u, 3.4 * u, {
        tilt: 0.5,
        thick: 0.35 * u,
        rimSpikes: 6,
        spikeLen: 3 * u,
      }),
      nose(d, u, 3.6, [0, 1, 0.3]),
      brow(d, u, 0.8),
      quadBeak(d, u),
    ],
    colors: [
      pc('#6a5a3a', '#dcd0a8', '#3e341e', 1, 0.6, '#d0603a'),
      pc('#b8905a', '#f0dcb4', '#7a5a30', 1, 0.55, '#d86a3a'),
      pc('#5c5a5a', '#cac4ba', '#302e2e', 1, 0.55, '#d0503a'),
    ],
  }),
  protocera: quad('protocera', QUAD, {
    length: 2,
    shape: { thick: { '@head': [2.4, 2.4, 1.3] } },
    extras: (d, u) => [
      frill(d, 'head', [0, 1 * u, 0.4 * u], 3 * u, 2.6 * u, { tilt: 0.65, thick: 0.3 * u }),
      quadBeak(d, u),
    ],
    colors: [
      pc('#a08a5a', '#ece0bc', '#6a5a34', 2, 0.2, '#b89a62'),
      pc('#d0b07a', '#f8ead0', '#8a6c40', 2, 0.18, '#e0c08a'),
      pc('#7a7670', '#d8d4ca', '#4a4640', 2, 0.18, '#9a948a'),
    ],
  }),
  psittacosaurus: biped('psittacosaurus', QUICK, {
    length: 2,
    shape: { thick: { '@head': [0.9, 1.1, 0.6] } },
    extras: (d, u) => [
      // Cheek horns and a row of bristles on the tail.
      horn(d, 'head', [0.8 * u, -0.2 * u, 1.2 * u], [1, -0.2, 0.2], 0.9 * u, 0.25 * u, true),
      spikes(d, joint(d, 'tail1')[2], joint(d, 'tail3')[2], 7, () => 1.1 * u, {
        dir: [0, 1, -0.3],
        r: 0.08 * u,
      }),
    ],
    colors: [
      pc('#8a7a4a', '#ece4c0', '#5a4e2e', 2, 0.15, '#c08a4a'),
      pc('#d0aa70', '#f8ead0', '#8a6a3c', 2, 0.14, '#d8a060'),
      pc('#706c66', '#d6d2c8', '#44403c', 2, 0.14, '#a08060'),
    ],
  }),
  chasmosaurus: quad('chasmosaurus', QUAD, {
    length: 5,
    extras: (d, u) => [
      frill(d, 'head', [0, 1.1 * u, 0.5 * u], 4.4 * u, 5.4 * u, {
        tilt: 0.55,
        thick: 0.35 * u,
        rimSpikes: 11,
        spikeLen: 0.5 * u,
      }),
      brow(d, u, 1.4),
      nose(d, u, 0.9),
      quadBeak(d, u),
    ],
    colors: [
      pc('#5a7040', '#dcd8a8', '#344424', 3, 0.7, '#c84a7a'),
      pc('#b48852', '#f0dcb0', '#74542e', 3, 0.6, '#d0507a'),
      pc('#5a5c60', '#cac6bc', '#343438', 3, 0.6, '#c85080'),
    ],
  }),
  centrosaurus: quad('centrosaurus', QUAD, {
    length: 5.5,
    extras: (d, u) => [
      frill(d, 'head', [0, 1.1 * u, 0.6 * u], 3.5 * u, 3.6 * u, {
        tilt: 0.5,
        thick: 0.35 * u,
        rimSpikes: 4,
        spikeLen: 1.4 * u,
      }),
      nose(d, u, 3.2, [0, 0.9, 0.7]),
      quadBeak(d, u),
    ],
    colors: [
      pc('#7a5a3a', '#e0ceaa', '#4a321e', 1, 0.5, '#d8a03a'),
      pc('#c09860', '#f4e0bc', '#7e5a34', 1, 0.45, '#e0a83a'),
      pc('#605a56', '#ccc6bc', '#38322e', 1, 0.45, '#e0a03a'),
    ],
  }),
  pentaceratops: quad('pentaceratops', QUAD, {
    detail: 1.06,
    length: 6.5,
    extras: (d, u) => [
      frill(d, 'head', [0, 1.1 * u, 0.5 * u], 4.8 * u, 6 * u, {
        tilt: 0.45,
        thick: 0.38 * u,
        rimSpikes: 13,
        spikeLen: 0.6 * u,
      }),
      brow(d, u, 4.2),
      nose(d, u, 1.4),
      // Cheek horns: the fourth and fifth.
      horn(d, 'head', [1.3 * u, -0.6 * u, 1.4 * u], [1, -0.4, 0.2], 1.4 * u, 0.35 * u, true),
      quadBeak(d, u),
    ],
    colors: [
      pc('#6a6a3e', '#dcd8a6', '#3e3e22', 2, 0.6, '#3a6ab0'),
      pc('#b8945a', '#f0dcb2', '#7a5a30', 2, 0.55, '#4a7ab8'),
      pc('#5c5e62', '#ccc8be', '#34363a', 2, 0.55, '#4a7ac0'),
    ],
  }),
  einiosaurus: quad('einiosaurus', QUAD, {
    length: 4.5,
    extras: (d, u) => [
      frill(d, 'head', [0, 1.1 * u, 0.6 * u], 3.4 * u, 3.4 * u, {
        tilt: 0.5,
        thick: 0.33 * u,
        rimSpikes: 2,
        spikeLen: 2.4 * u,
      }),
      // The nose horn curves forward and down, like a bottle opener.
      horn(d, 'head', [0, 0.9 * u, 3.8 * u], [0, 0.5, 1], 2.8 * u, 0.5 * u),
      quadBeak(d, u),
    ],
    colors: [
      pc('#7a6a40', '#e2d6ac', '#4a4024', 1, 0.45, '#b85a3a'),
      pc('#c8a064', '#f6e2be', '#846238', 1, 0.42, '#c86a3a'),
      pc('#626060', '#cec8be', '#383636', 1, 0.42, '#c05a3a'),
    ],
  }),

  // ---------- armoured ----------

  ankylo: quad('ankylo', ARMOUR, {
    length: 7,
    extras: (d, u) => {
      const tip = d.gait.tail[d.gait.tail.length - 1] ?? 'tail7';
      return [
        knobs(
          d,
          joint(d, 'tail3')[2],
          joint(d, 'chest')[2],
          9,
          [0, 0.9 * u, -0.9 * u, 1.8 * u, -1.8 * u],
          0.5 * u,
        ),
        spikes(d, joint(d, 'tail2')[2], joint(d, 'chest')[2], 6, () => 1.1 * u, {
          side: 2.6 * u,
          dir: [1, 0.1, -0.2],
          r: 0.35 * u,
        }),
        horn(d, 'head', [0.9 * u, 0.6 * u, -0.6 * u], [1, 0.3, -0.6], 1 * u, 0.4 * u, true),
        club(d, tip, 1.5 * u),
      ];
    },
    colors: [
      pc('#6a6040', '#d6ccaa', '#a08a4a', 2, 0.5, '#9a8a5a'),
      pc('#a8865a', '#ead6b0', '#6e5432', 2, 0.45, '#b49a6a'),
      pc('#5a5652', '#c6c0b4', '#8a7a62', 2, 0.45, '#8a7e6e'),
    ],
  }),
  edmontonia: quad('edmontonia', ARMOUR, {
    length: 6.5,
    extras: (d, u) => [
      knobs(
        d,
        joint(d, 'tail3')[2],
        joint(d, 'chest')[2],
        9,
        [0, 0.9 * u, -0.9 * u, 1.8 * u, -1.8 * u],
        0.45 * u,
      ),
      // Great spikes forward from the shoulders.
      spikes(
        d,
        joint(d, 'chest')[2] - 1 * u,
        joint(d, 'chest')[2] + 1.5 * u,
        3,
        (t) => (1.8 + 1.6 * t) * u,
        {
          side: 2.4 * u,
          dir: [0.7, 0.2, 0.7],
          r: 0.45 * u,
        },
      ),
    ],
    colors: [
      pc('#5e5a3c', '#d2cca6', '#3a3624', 3, 0.6, '#c8a060'),
      pc('#a4845a', '#e8d4ae', '#6a5234', 3, 0.55, '#d0a868'),
      pc('#585654', '#c4beb4', '#343230', 3, 0.55, '#c0a070'),
    ],
  }),
  sauropelta: quad('sauropelta', ARMOUR, {
    length: 5.5,
    shape: { len: { '@tail': 0.75 } },
    extras: (d, u) => [
      knobs(
        d,
        joint(d, 'tail5')[2],
        joint(d, 'chest')[2],
        11,
        [0, 0.9 * u, -0.9 * u, 1.7 * u, -1.7 * u],
        0.42 * u,
      ),
      // Tall spikes up from the neck.
      spikes(d, joint(d, 'chest')[2] + 0.5 * u, joint(d, 'chest')[2] + 2.5 * u, 3, () => 2.6 * u, {
        side: 1.2 * u,
        dir: [0.5, 1, 0.2],
        r: 0.45 * u,
      }),
    ],
    colors: [
      pc('#6e6440', '#dad0aa', '#44402a', 2, 0.5, '#a08a5a'),
      pc('#b08c5a', '#eed8b2', '#725634', 2, 0.45, '#b89a68'),
      pc('#5c5854', '#c8c2b8', '#36322e', 2, 0.45, '#948878'),
    ],
  }),
  euoplocephalus: quad('euoplocephalus', ARMOUR, {
    length: 6,
    extras: (d, u) => {
      const tip = d.gait.tail[d.gait.tail.length - 1] ?? 'tail7';
      return [
        knobs(
          d,
          joint(d, 'tail3')[2],
          joint(d, 'chest')[2],
          10,
          [0, 1 * u, -1 * u, 1.9 * u, -1.9 * u],
          0.55 * u,
          true,
        ),
        club(d, tip, 1.4 * u),
      ];
    },
    colors: [
      pc('#5a5a3e', '#d2ceaa', '#8a7a4a', 3, 0.55, '#8a7a4a'),
      pc('#a08060', '#e6d2b0', '#6a5038', 3, 0.5, '#a08060'),
      pc('#56544e', '#c2bcb0', '#7e7262', 3, 0.5, '#7e7262'),
    ],
  }),
  minmi: quad('minmi', ARMOUR, {
    length: 3,
    shape: { len: { '@front': 0.8, '@hind': 0.8 } },
    extras: (d, u) => [
      knobs(d, joint(d, 'tail4')[2], joint(d, 'chest')[2], 9, [0, 0.9 * u, -0.9 * u], 0.4 * u),
    ],
    colors: [
      pc('#7a6e48', '#e0d8b4', '#4a442c', 2, 0.25, '#a8986a'),
      pc('#c49e66', '#f4e2c0', '#7e6038', 2, 0.24, '#d0aa76'),
      pc('#66625c', '#d0cac0', '#3e3a36', 2, 0.24, '#8e8678'),
    ],
  }),
  gastonia: quad('gastonia', ARMOUR, {
    length: 5,
    extras: (d, u) => [
      knobs(
        d,
        joint(d, 'tail3')[2],
        joint(d, 'chest')[2],
        8,
        [0, 0.9 * u, -0.9 * u],
        0.4 * u,
        true,
      ),
      spikes(
        d,
        joint(d, 'tail6')[2],
        joint(d, 'chest')[2],
        9,
        (t) => (1.2 + 1.2 * Math.sin(Math.PI * t)) * u,
        {
          side: 2.3 * u,
          dir: [1, 0.35, -0.15],
          r: 0.38 * u,
        },
      ),
    ],
    colors: [
      pc('#6a5a3e', '#dcceaa', '#3e3424', 1, 0.4, '#c09060'),
      pc('#b48a58', '#f0dab2', '#745430', 1, 0.38, '#c89a68'),
      pc('#5a5654', '#c8c2b8', '#343030', 1, 0.38, '#b09070'),
    ],
  }),

  // ---------- plated ----------

  stegosaurus: quad('stegosaurus', PLATED, {
    length: 9,
    extras: (d, u) => {
      const tail = d.gait.tail;
      const tip = joint(d, tail[tail.length - 2] ?? 'tail6')[2];
      return [
        plates(
          d,
          joint(d, tail[4] ?? 'tail5')[2],
          joint(d, 'chest')[2] + 1.5 * u,
          15,
          (t) => (1.6 + 3.2 * Math.sin(Math.PI * (0.15 + 0.7 * t))) * u,
          {
            rows: 2,
          },
        ),
        // The thagomizer: four spikes at the tail's end.
        spikes(d, tip - 1 * u, tip + 1 * u, 2, () => 2.6 * u, {
          side: 0.5 * u,
          dir: [1, 0.6, -0.5],
          r: 0.3 * u,
        }),
      ];
    },
    colors: [
      pc('#5a7040', '#dcd8a8', '#3a4a28', 2, 0.6, '#c85a3a'),
      pc('#b88a52', '#f0dcb0', '#7a5630', 2, 0.55, '#d0683a'),
      pc('#5c5e60', '#cac6bc', '#36383a', 2, 0.55, '#d0603a'),
    ],
  }),
  kentrosaurus: quad('kentrosaurus', PLATED, {
    length: 4.5,
    extras: (d, u) => {
      const tail = d.gait.tail;
      return [
        plates(d, joint(d, 'spine')[2], joint(d, 'chest')[2] + 1.5 * u, 6, () => 1.8 * u, {
          rows: 2,
        }),
        // From the hips back, spikes instead of plates; one on each shoulder.
        spikes(
          d,
          joint(d, tail[5] ?? 'tail6')[2],
          joint(d, 'spine')[2],
          7,
          (t) => (2.8 - 1 * t) * u,
          { side: 0.4 * u, dir: [0.4, 1, -0.6], r: 0.3 * u },
        ),
        spikes(
          d,
          joint(d, 'chest')[2] - 0.5 * u,
          joint(d, 'chest')[2] - 0.5 * u,
          1,
          () => 2.4 * u,
          { side: 2.2 * u, dir: [1, 0.2, -0.3], r: 0.35 * u },
        ),
      ];
    },
    colors: [
      pc('#7a6a3a', '#e2d6aa', '#4a4022', 1, 0.35, '#c8903a'),
      pc('#c8a060', '#f6e2bc', '#866438', 1, 0.32, '#d89a3a'),
      pc('#626060', '#cec8be', '#383636', 1, 0.32, '#d0903a'),
    ],
  }),

  // ---------- duck-bills and kin ----------

  iguanodon: biped('iguanodon', BILL, {
    length: 10,
    shape: { thick: { pelvis: [1, 1.05, 1], spine: [1.02, 1.05, 1] } },
    extras: (d, u) => [
      // The thumb spike.
      horn(d, 'handL', [0, 0.1 * u, 0.2 * u], [0, 0.8, 0.4], 1.3 * u, 0.3 * u, true),
    ],
    colors: [
      pc('#6a7a4a', '#dedcb0', '#46562e', 1, 0.9, '#8a9a5a'),
      pc('#b8905a', '#f2dcb4', '#7a5a32', 1, 0.8, '#c8a06a'),
      pc('#5e6064', '#ccc8c0', '#383a3e', 1, 0.8, '#808286'),
    ],
  }),
  maiasaura: biped('maiasaura', BILL, {
    length: 9,
    shape: { thick: { '@head': [0.9, 0.82, 1.2] } },
    extras: (d, u) => [
      horn(d, 'browL', [0, 0.1 * u, 0.3 * u], [0.1, 1, 0.3], 0.6 * u, 0.35 * u, true),
    ],
    colors: [
      pc('#7a6a4a', '#e2d6b2', '#4e4430', 2, 0.7, '#a08a62'),
      pc('#c49a64', '#f4e2c0', '#80603a', 2, 0.65, '#d4aa78'),
      pc('#686460', '#d0ccc4', '#403c38', 2, 0.65, '#88847e'),
    ],
  }),
  paraso: biped('paraso', BILL, {
    detail: 1.13,
    length: 9.5,
    extras: (d, u) => [
      // The long hollow crest sweeping back from the head.
      crest(d, 'head', [
        [0, 1 * u, 1.4 * u, 0.55 * u],
        [0, 1.9 * u, -0.6 * u, 0.5 * u],
        [0, 2.7 * u, -2.6 * u, 0.42 * u],
        [0, 3.2 * u, -4.2 * u, 0.32 * u],
      ]),
    ],
    colors: [
      pc('#6a7a3a', '#e0dcae', '#3e4a22', 1, 0.7, '#d0602a'),
      pc('#c09a58', '#f4e2b8', '#7a5a2a', 1, 0.65, '#d86a2a'),
      pc('#5a5e62', '#cecac0', '#34383c', 1, 0.65, '#d0502a'),
    ],
  }),
  edmonto: biped('edmonto', BILL, {
    detail: 1.13,
    length: 12,
    shape: { thick: { '@head': [0.85, 0.75, 1.4], spine: [1.02, 1.05, 1] } },
    colors: [
      pc('#6a6e4a', '#dcdab2', '#44482e', 3, 1, '#8a8e62'),
      pc('#b4905e', '#f0dcb6', '#745634', 3, 0.9, '#c8a46e'),
      pc('#5a5c60', '#c8c6c0', '#36383c', 3, 0.9, '#7c7e82'),
    ],
  }),
  corythosaurus: biped('corythosaurus', BILL, {
    length: 9,
    extras: (d, u) => [
      // A round helmet crest like half a dinner plate.
      fin(d, 'head', [0, 0.9 * u, 2.4 * u], [0, 1 * u, -1.2 * u], [0, 3.6 * u, 0.4 * u], 0.45 * u),
      crest(d, 'head', [
        [0, 1.2 * u, 2.2 * u, 0.4 * u],
        [0, 3 * u, 1.2 * u, 0.4 * u],
        [0, 3.2 * u, -0.2 * u, 0.4 * u],
        [0, 1.4 * u, -1 * u, 0.35 * u],
      ]),
    ],
    colors: [
      pc('#4e6a52', '#d6d6b0', '#2e4232', 1, 0.7, '#3a7ab0'),
      pc('#b0905a', '#f0dcb4', '#705630', 1, 0.65, '#4a8ab8'),
      pc('#565a60', '#cacac4', '#32363c', 1, 0.65, '#4a8ac0'),
    ],
  }),
  lambeosaurus: biped('lambeosaurus', BILL, {
    length: 9.5,
    extras: (d, u) => [
      // A hatchet crest: a tall blade forward and a spur back.
      fin(d, 'head', [0, 0.9 * u, 2.6 * u], [0, 1 * u, 0], [0, 3.4 * u, 2 * u], 0.4 * u),
      fin(d, 'head', [0, 1 * u, 0.6 * u], [0, 1 * u, -0.8 * u], [0, 2 * u, -2.4 * u], 0.35 * u),
    ],
    colors: [
      pc('#6a5a3a', '#e0d4ac', '#3e321e', 2, 0.7, '#c84a3a'),
      pc('#c09a5e', '#f4e0ba', '#7c5a32', 2, 0.65, '#d05a3a'),
      pc('#5c5a5a', '#ccc6bc', '#343232', 2, 0.65, '#c84a3a'),
    ],
  }),
  hypsilophodon: biped('hypsilophodon', QUICK, {
    length: 1.8,
    colors: [
      pc('#7a8a4a', '#e6e6bc', '#4e5a2e', 1, 0.12, '#9aa862'),
      pc('#cca86e', '#f8eacc', '#86683c', 1, 0.11, '#dcb47c'),
      pc('#6c6c66', '#d6d4cc', '#42423e', 1, 0.11, '#8c8c84'),
    ],
  }),
  ouranosaurus: biped('ouranosaurus', BILL, {
    detail: 1.16,
    length: 8,
    extras: (d, u) => [
      sail(d, joint(d, 'tail3')[2], joint(d, 'neck')[2], 3.4 * u, 11),
      horn(d, 'browL', [0, 0, 0.6 * u], [0, 1, 0.5], 0.7 * u, 0.3 * u, true),
    ],
    colors: [
      pc('#7a6a42', '#e2d6ae', '#4a4026', 1, 0.6, '#c86a3a'),
      pc('#c8a060', '#f6e2bc', '#846238', 1, 0.55, '#d87a3a'),
      pc('#626060', '#cec8be', '#383636', 1, 0.55, '#d06a3a'),
    ],
  }),
  tenontosaurus: biped('tenontosaurus', BILL, {
    detail: 1.12,
    length: 7,
    shape: { len: { '@tail': 1.55 }, thick: { '@tail': [0.8, 0.95, 1] } },
    colors: [
      pc('#6e6a4a', '#dedab2', '#46442e', 1, 0.55, '#a08a5a'),
      pc('#ba9260', '#f2dcb6', '#785834', 1, 0.5, '#cc9e6a'),
      pc('#5e5c5a', '#ccc8c0', '#383634', 1, 0.5, '#8a8682'),
    ],
  }),
  muttaburrasaurus: biped('muttaburrasaurus', BILL, {
    length: 8,
    extras: (d, u) => [
      // A hollow bump on the nose.
      crest(d, 'head', [
        [0, 1.3 * u, 1.4 * u, 0.7 * u],
        [0, 1.6 * u, 2.6 * u, 0.6 * u],
        [0, 1.1 * u, 3.4 * u, 0.4 * u],
      ]),
    ],
    colors: [
      pc('#6a6040', '#dcd2aa', '#40382a', 3, 0.6, '#9a8a5a'),
      pc('#b48c5a', '#f0dab2', '#745434', 3, 0.55, '#c49a6a'),
      pc('#5c5856', '#cac4ba', '#363230', 3, 0.55, '#8a847c'),
    ],
  }),
  leaellyna: biped('leaellyna', QUICK, {
    length: 2,
    shape: { len: { '@tail': 2.2 } },
    colors: [
      pc('#6a5a4a', '#e6dccc', '#3e342a', 0, 0.1, '#9a8a7a', '#3a2a1a'),
      pc('#c4a07a', '#f6e8d4', '#7c603e', 0, 0.1, '#d8b890', '#3a2a1a'),
      pc('#7a7674', '#e0dedc', '#4a4644', 0, 0.1, '#a8a4a0', '#3a2a1a'),
    ],
  }),

  // ---------- the thick-head ----------

  pachy: biped('pachy', BILL, {
    length: 4.5,
    shape: { len: { neck: 1.1, '@front': 1.4 }, thick: { '@head': [0.9, 0.95, 0.8] } },
    extras: (d, u) => [dome(d, 'head', [0, 0.9 * u, 0.5 * u], 1.5 * u)],
    colors: [
      pc('#6a5a42', '#e0d4b0', '#3e3426', 1, 0.3, '#c8a070'),
      pc('#c09a64', '#f4e2c0', '#7c5c38', 1, 0.28, '#d8b07a'),
      pc('#5e5a58', '#ccc6be', '#363230', 1, 0.28, '#b09a80'),
    ],
  }),
};
