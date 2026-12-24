import { zoneWidth } from './ease';
import type { Mechanic } from './types';

export interface TimingState {
  t: number;
  /** Marker position, 0 to 1. */
  pos: number;
  /** Width of the green zone, centred on 0.5. */
  zone: number;
  hits: number;
  misses: number;
}

export const timing: Mechanic<TimingState> = {
  create: (level) => ({ t: 0, pos: 0.5, zone: zoneWidth(level), hits: 0, misses: 0 }),
  press(s) {
    if (Math.abs(s.pos - 0.5) < s.zone / 2) {
      const hits = s.hits + 1;
      return { state: { ...s, hits }, events: [{ type: 'hit', hits }] };
    }
    return { state: { ...s, misses: s.misses + 1 }, events: [{ type: 'miss' }] };
  },
  update(s, dt) {
    const t = s.t + dt;
    return { ...s, t, pos: 0.5 + 0.5 * Math.sin(t * 2.6) };
  },
  outcome: (s) => (s.hits >= 3 ? 'caught' : s.misses >= 3 ? 'escaped' : 'playing'),
};
