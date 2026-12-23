import type { Species } from '@/game/types';

export interface Job {
  emoji: string;
  name: string;
  /** What it does, for the farm tab. */
  about: string;
  /** Seconds between two things it brings; null for jobs that help all the time. */
  every: number | null;
  /** The little sign over its head when it brings something. */
  popup: string;
}

export const JOBS: Record<Species, Job> = {
  longneck: {
    emoji: '🍎',
    name: 'сборщик фруктов',
    about: 'достаёт фрукты с высоких деревьев: +🥕',
    every: 45,
    popup: '+🥕',
  },
  ptero: {
    emoji: '✉️',
    name: 'почтальон',
    about: 'разносит письма жителям: +🪙3',
    every: 60,
    popup: '+🪙',
  },
  raptor: {
    emoji: '🐕',
    name: 'пастух',
    about: 'находит потерянные яйца в долине: +🥚',
    every: 180,
    popup: '+🥚',
  },
  triceratops: {
    emoji: '🚜',
    name: 'пахарь',
    about: 'вспахивает грядки: морковка растёт быстрее',
    every: null,
    popup: '',
  },
  ankylo: {
    emoji: '🛡️',
    name: 'сторож',
    about: 'охраняет ферму: всем динозаврам спокойнее',
    every: null,
    popup: '',
  },
  trex: {
    emoji: '🌟',
    name: 'звезда фермы',
    about: 'посетители платят больше, чтобы увидеть ти-рекса',
    every: null,
    popup: '',
  },
  spino: {
    emoji: '🌟',
    name: 'звезда фермы',
    about: 'посетители платят больше, чтобы увидеть спинозавра',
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
