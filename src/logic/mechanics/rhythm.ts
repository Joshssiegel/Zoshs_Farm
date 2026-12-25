import type { Mechanic } from './types';

/** How far from the line a bell can be tapped, in seconds either way. */
const WINDOW = 0.2;
const FIRST_BELL = 1.6;
/** The tap that starts the round is often a double one. Nothing can be on the line yet, so it is let off. */
const SETTLE = 0.4;

export interface Bell {
  /** Seconds from the start at which the bell crosses the line. */
  at: number;
  done: boolean;
}

export interface RhythmState {
  t: number;
  notes: Bell[];
  hits: number;
  /** A tap with no bell on the line. */
  strayed: boolean;
  /** How fast the bells fly past, where 1 is the usual. */
  pace: number;
}

interface Tune {
  /** Fewest and most bells in a round. */
  bells: readonly [number, number];
  /** Shortest and longest time between two, in seconds. More than two windows, so a tap is never for either of two bells. */
  gap: readonly [number, number];
  pace: number;
}

/** A different tune every round, and every bell has to be rung. */
const bells = ({ bells: [fewest, most], gap: [short, long], pace }: Tune): Mechanic<RhythmState> => ({
  create(_level, random) {
    const count = fewest + Math.floor(random() * (most - fewest + 1));
    const notes: Bell[] = [];
    for (let at = FIRST_BELL; notes.length < count; at += short + random() * (long - short)) notes.push({ at, done: false });
    return { t: 0, hits: 0, strayed: false, pace, notes };
  },
  press(s) {
    if (s.t < SETTLE) return { state: s, events: [] };
    const index = s.notes.findIndex((n) => !n.done && Math.abs(n.at - s.t) < WINDOW);
    if (index < 0) return { state: { ...s, strayed: true }, events: [{ type: 'miss' }] };
    const hits = s.hits + 1;
    const notes = s.notes.map((n, i) => (i === index ? { ...n, done: true } : n));
    return { state: { ...s, notes, hits }, events: [{ type: 'bell', hits }] };
  },
  update: (s, dt) => ({ ...s, t: s.t + dt }),
  outcome(s) {
    if (s.strayed || s.notes.some((n) => !n.done && s.t - n.at >= WINDOW)) return 'escaped';
    return s.hits === s.notes.length ? 'caught' : 'playing';
  },
});

export const rhythm = bells({ bells: [5, 6], gap: [0.5, 1.1], pace: 1 });
/** The same for a legend: longer and faster. */
export const peal = bells({ bells: [9, 10], gap: [0.42, 0.72], pace: 1.5 });
