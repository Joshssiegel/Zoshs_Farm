import { describe, expect, it } from 'vitest';
import { FISH } from '../src/logic/fish';
import { MECHANICS } from '../src/logic/mechanics';
import type { RhythmState } from '../src/logic/mechanics/rhythm';
import { nextRandom } from '../src/logic/random';

type Kind = 'rhythm' | 'peal';

function start(seed = 1, kind: Kind = 'rhythm') {
  return MECHANICS[kind].create(1, () => {
    const roll = nextRandom(seed);
    seed = roll.seed;
    return roll.value;
  });
}
const { press, update, outcome } = MECHANICS.rhythm;

/** Advances to an absolute time in frames of 1/hz. */
function until(s: RhythmState, time: number, hz = 60) {
  while (s.t < time - 1e-9) s = update(s, 1 / hz, false);
  return s;
}
/** Rings the first `count` bells, each `off` seconds from the line. */
function ring(s: RhythmState, count = s.notes.length, hz = 60, off = 0) {
  for (const { at } of s.notes.slice(0, count)) s = press(until(s, at + off, hz)).state;
  return s;
}
const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919);

describe('the tune', () => {
  it.each([['rhythm', [5, 6], 0.5, 1.1], ['peal', [9, 10], 0.42, 0.72]] as const)('of %s has %j bells, at uneven times', (kind, counts, short, long) => {
    const rounds = SEEDS.map((seed) => start(seed, kind).notes);
    expect([...new Set(rounds.map((n) => n.length))].sort((a, b) => a - b)).toEqual(counts);
    const gaps = rounds.flatMap((notes) => notes.slice(1).map((n, i) => n.at - notes[i]!.at));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(short);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(long);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan((long - short) * 0.9);
  });

  it('is different every round', () => {
    expect(start(1).notes).not.toEqual(start(2).notes);
  });

  it('is longer and faster for the sturgeon', () => {
    expect(FISH.star.mechanic).toBe('peal');
    expect(start(1, 'peal').pace).toBeGreaterThan(start(1).pace);
  });
});

describe('ringing the bells', () => {
  it.each([-0.15, 0.15])('rings a bell tapped %f s from the line', (off) => {
    const step = press(until(start(), 1.6 + off));
    expect(step.state.hits).toBe(1);
    expect(step.events).toEqual([{ type: 'bell', hits: 1 }]);
  });

  it.each([30, 60, 120])('lands the fish at once when every bell is rung (%i Hz)', (hz) => {
    for (const kind of ['rhythm', 'peal'] as const) {
      const s = start(3, kind);
      expect(outcome(ring(s, s.notes.length - 1, hz))).toBe('playing');
      expect(outcome(ring(s, s.notes.length, hz))).toBe('caught');
    }
  });

  it('loses the fish on one bell missed, first or last', () => {
    expect(outcome(until(start(), 1.75))).toBe('playing');
    expect(outcome(until(start(), 1.85))).toBe('escaped');
    const s = ring(start(), start().notes.length - 1);
    expect(outcome(until(s, s.notes.at(-1)!.at + 0.25))).toBe('escaped');
  });

  it.each([0.5, 1.35])('loses the fish on a stray tap at %f s', (time) => {
    const step = press(until(start(), time));
    expect(step.events).toEqual([{ type: 'miss' }]);
    expect(outcome(step.state)).toBe('escaped');
  });

  it('loses the fish when a bell is tapped twice', () => {
    expect(outcome(press(ring(start(), 1)).state)).toBe('escaped');
  });

  it('forgives a double tap at the very start', () => {
    const step = press(until(start(), 0.2));
    expect(step.events).toEqual([]);
    expect(outcome(ring(step.state))).toBe('caught');
  });
});
