import type { Species } from '@/game/types';

export interface Job {
  emoji: string;
  /** A farm star: visitors pay more to see it. */
  star: boolean;
  /** Seconds between two things it brings; null for jobs that help all the time. */
  every: number | null;
  /** The little sign over its head when it brings something. */
  popup: string;
}

export const JOBS: Record<Species, Job> = {
  longneck: {
    emoji: '🍎',
    star: false,
    every: 45,
    popup: '+🥕',
  },
  ptero: {
    emoji: '✉️',
    star: false,
    every: 60,
    popup: '+🪙',
  },
  raptor: {
    emoji: '🐕',
    star: false,
    every: 180,
    popup: '+🥚',
  },
  triceratops: {
    emoji: '🚜',
    star: false,
    every: null,
    popup: '',
  },
  ankylo: {
    emoji: '🛡️',
    star: false,
    every: null,
    popup: '',
  },
  trex: {
    emoji: '🌟',
    star: true,
    every: null,
    popup: '',
  },
  spino: {
    emoji: '🌟',
    star: true,
    every: null,
    popup: '',
  },
};

export const PTERO_COINS = 3;
/** Happiness a dinosaur needs before it works. */
export const WORK_HAPPY = 50;
/** Two dinosaurs this happy, of one kind and in one pen, sometimes lay an egg. */
export const BREED_HAPPY = 70;
export const BREED_SECONDS = 150;
/** Not more eggs than this wait in the nest. */
export const MAX_EGGS = 6;
/** Gardens grow this much faster with a happy triceratops on the farm. */
export const PLOUGH_SPEED = 1.5;
/** Extra happiness for everybody when a happy ankylosaurus keeps watch. */
export const GUARD_BONUS = 5;
