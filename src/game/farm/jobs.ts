import { SPECIES, EVERY_SPECIES, type Role } from '@/game/species';
import type { Dino, Species } from '@/game/types';

export interface Job {
  emoji: string;
  /** A farm star: visitors pay more to see it. */
  star: boolean;
  /** Seconds between two things it brings; null for jobs that help all the time. */
  every: number | null;
  /** The little sign over its head when it brings something. */
  popup: string;
}

/** Every farm job; each species has one (SPECIES[s].role). */
export const ROLES: Record<Role, Job> = {
  fruit: { emoji: '🍎', star: false, every: 45, popup: '+🥕' },
  mail: { emoji: '✉️', star: false, every: 60, popup: '+🪙' },
  eggs: { emoji: '🐕', star: false, every: 180, popup: '+🥚' },
  plow: { emoji: '🚜', star: false, every: null, popup: '' },
  guard: { emoji: '🛡️', star: false, every: null, popup: '' },
  star: { emoji: '🌟', star: true, every: null, popup: '' },
  music: { emoji: '🎺', star: false, every: null, popup: '' },
  fish: { emoji: '🎣', star: false, every: 70, popup: '+🍖' },
  dig: { emoji: '💎', star: false, every: 120, popup: '+🪙' },
  nanny: { emoji: '🍼', star: false, every: null, popup: '' },
};

export const roleOf = (species: Species): Role => SPECIES[species].role;

/** A lab kind does the jobs of both its halves. */
export const rolesOf = (d: Pick<Dino, 'species' | 'hybrid'>): Role[] =>
  d.hybrid && roleOf(d.hybrid.parts) !== roleOf(d.species)
    ? [roleOf(d.species), roleOf(d.hybrid.parts)]
    : [roleOf(d.species)];

export const hasRole = (d: Pick<Dino, 'species' | 'hybrid'>, role: Role) =>
  rolesOf(d).includes(role);

/** The role that brings things now and then (its timer is `work`), if any. */
export const workRole = (d: Pick<Dino, 'species' | 'hybrid'>): Role | null =>
  rolesOf(d).find((r) => ROLES[r].every !== null) ?? null;

/** The job shown for a dinosaur: the one that brings things, or its first. */
export const jobOf = (d: Pick<Dino, 'species' | 'hybrid'>): Job =>
  ROLES[workRole(d) ?? roleOf(d.species)];

/** Visitors pay more to see a star — and every new kind from the lab. */
export const isStar = (d: Pick<Dino, 'species' | 'hybrid'>) =>
  d.hybrid !== undefined || rolesOf(d).some((r) => ROLES[r].star);

/** The job of each species. */
export const JOBS = Object.fromEntries(
  EVERY_SPECIES.map((s) => [s, ROLES[SPECIES[s].role]]),
) as Record<Species, Job>;

export const PTERO_COINS = 3;
/** Coins a digger finds. */
export const DIG_COINS = 5;
/** Happiness a dinosaur needs before it works. */
export const WORK_HAPPY = 50;
/** Two dinosaurs this happy, of one kind and in one pen, sometimes lay an egg. */
export const BREED_HAPPY = 70;
export const BREED_SECONDS = 150;
/** A happy nanny on the farm: pairs lay eggs this much faster. */
export const NANNY_SPEED = 1.5;
/** Not more eggs than this wait in the nest. */
export const MAX_EGGS = 6;
/** Gardens grow this much faster with a happy plougher on the farm. */
export const PLOUGH_SPEED = 1.5;
/** Extra happiness for everybody when a happy guard keeps watch. */
export const GUARD_BONUS = 5;
/** Extra happiness for everybody when a happy musician trumpets. */
export const MUSIC_BONUS = 5;
