import type { Mechanic } from './types';

export const BELLS_TO_LAND = 5;

export interface Bell {
  /** Seconds from the start at which the bell crosses the line. */
  at: number;
  done: boolean;
}

export interface RhythmState {
  t: number;
  notes: Bell[];
  hits: number;
}

export const rhythm: Mechanic<RhythmState> = {
  create: () => ({
    t: 0,
    hits: 0,
    notes: Array.from({ length: 8 }, (_, i) => ({ at: 1.6 + i * 0.7, done: false })),
  }),
  press(s) {
    const index = s.notes.findIndex((n) => !n.done && Math.abs(n.at - s.t) < 0.2);
    if (index < 0) return { state: s, events: [{ type: 'miss' }] };
    const hits = s.hits + 1;
    const notes = s.notes.map((n, i) => (i === index ? { ...n, done: true } : n));
    return { state: { ...s, notes, hits }, events: [{ type: 'bell', hits }] };
  },
  update: (s, dt) => ({ ...s, t: s.t + dt }),
  outcome(s) {
    if (s.t <= s.notes[s.notes.length - 1]!.at + 0.3) return 'playing';
    return s.hits >= BELLS_TO_LAND ? 'caught' : 'escaped';
  },
};
