import type { CreatureDesc } from '../species';

/** The head's measure: its eye's size (head ornaments are given in eyes). */
export const eyeOf = (d: CreatureDesc) => d.eyes[0]?.r ?? 0.3;
