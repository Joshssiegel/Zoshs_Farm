import { describe, expect, it } from 'vitest';
import { MECHANICS } from '../src/logic/mechanics';
import type { RhythmState } from '../src/logic/mechanics/rhythm';

const rhythm = MECHANICS.rhythm;

/** Advances to an absolute time in frames of 1/hz. */
function until(s: RhythmState, time: number, hz = 60) {
  while (s.t < time - 1e-9) s = rhythm.update(s, 1 / hz, false);
  return s;
}

/** Bell times from the prototype. */
const BELLS = [1.6, 2.3, 3.0, 3.7, 4.4, 5.1, 5.8, 6.5];

function playBells(times: number[], hz = 60) {
  let s = rhythm.create(1, () => 0);
  for (const time of times) s = rhythm.press(until(s, time, hz)).state;
  return s;
}

describe('rhythm mechanic', () => {
  it('lays out eight bells, 0.7 s apart from 1.6 s', () => {
    const times = rhythm.create(1, () => 0).notes.map((n) => n.at);
    expect(times).toHaveLength(8);
    times.forEach((at, i) => expect(at).toBeCloseTo(BELLS[i]!, 9));
  });

  it.each([1.45, 1.75])('rings a bell tapped within 0.2 s (at %f)', (time) => {
    const step = rhythm.press(until(rhythm.create(1, () => 0), time));
    expect(step.state.hits).toBe(1);
    expect(step.events).toEqual([{ type: 'bell', hits: 1 }]);
  });

  it.each([1.35, 1.85])('counts a tap off the beat as a miss (at %f)', (time) => {
    const step = rhythm.press(until(rhythm.create(1, () => 0), time));
    expect(step.state.hits).toBe(0);
    expect(step.events).toEqual([{ type: 'miss' }]);
  });

  it('rings each bell only once', () => {
    const once = rhythm.press(until(rhythm.create(1, () => 0), 1.6)).state;
    expect(rhythm.press(once).events).toEqual([{ type: 'miss' }]);
  });

  it('plays on until 0.3 s after the last bell, even with 5 already rung', () => {
    const s = playBells(BELLS.slice(0, 5));
    expect(rhythm.outcome(until(s, 6.75))).toBe('playing');
    expect(rhythm.outcome(until(s, 6.85))).toBe('caught');
  });

  it.each([30, 60, 120])('lands on 5 of 8 and loses on 4 (%i Hz)', (hz) => {
    expect(rhythm.outcome(until(playBells(BELLS.slice(0, 5), hz), 7, hz))).toBe('caught');
    expect(rhythm.outcome(until(playBells(BELLS.slice(0, 4), hz), 7, hz))).toBe('escaped');
  });
});
