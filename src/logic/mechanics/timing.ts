import { zoneWidth } from './ease';
import type { Mechanic } from './types';

export const HITS_TO_LAND = 3;
export const MISSES_TO_LOSE = 3;

export interface TimingState {
  t: number;
  /** Marker position, 0 to 1. */
  pos: number;
  /** Centre of the green zone, 0 to 1. */
  center: number;
  /** Width of the green zone. */
  zone: number;
  hits: number;
  misses: number;
}

export const timing: Mechanic<TimingState> = {
  create: (level) => ({ t: 0, pos: 0.5, center: 0.5, zone: zoneWidth(level), hits: 0, misses: 0 }),
  press(s) {
    if (Math.abs(s.pos - s.center) < s.zone / 2) {
      const hits = s.hits + 1;
      return { state: { ...s, hits }, events: [{ type: 'hit', hits }] };
    }
    return { state: { ...s, misses: s.misses + 1 }, events: [{ type: 'miss' }] };
  },
  update(s, dt) {
    const t = s.t + dt;
    return { ...s, t, pos: 0.5 + 0.5 * Math.sin(t * 2.6) };
  },
  outcome: (s) => (s.hits >= HITS_TO_LAND ? 'caught' : s.misses >= MISSES_TO_LOSE ? 'escaped' : 'playing'),
};
