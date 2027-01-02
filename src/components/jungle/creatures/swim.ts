import type { CreatureDesc } from './species';

/**
 * How a swimmer moves through the water besides going round: how fast it beats (a plesiosaur's
 * slow wingbeats, an ichthyosaur's quick tail), and now and then a short dive — the nose down,
 * under, and back up — so it does not glide along like a toy on a string.
 */
export function swimBeat(d: CreatureDesc): number {
  const style = d.gait.swim?.style ?? 'flap';
  return style === 'flap' ? 2.4 : style === 'tail' ? 5.2 : 3.6;
}

/** The dive now: depth below the usual (m) and the body's pitch (nose down positive). */
export function swimDip(d: CreatureDesc, t: number, seed: number): { dy: number; pitch: number } {
  // Every ~14 s (a little different for each animal), a dive lasting ~4 s.
  const period = 14 + (seed % 5);
  const u = ((t + seed * 3.7) % period) / 4;
  if (u >= 1) return { dy: 0, pitch: 0 };
  const depth = d.thickRef * 1.4;
  return {
    dy: -depth * Math.sin(u * Math.PI),
    pitch: 0.28 * Math.cos(u * Math.PI) * Math.sin(u * Math.PI) * 2,
  };
}
