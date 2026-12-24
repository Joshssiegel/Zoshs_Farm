import { describe, expect, it } from 'vitest';
import { MECHANICS } from '../src/logic/mechanics';
import type { BarState } from '../src/logic/mechanics/bar';

const bar = MECHANICS.bar;
type Policy = (s: BarState, time: number) => boolean;

function start(level = 1, seed = 0.42) {
  return bar.create(level, () => seed);
}

function run(from: BarState, seconds: number, hz: number, holding: Policy) {
  let s = from;
  for (let i = 0; i < Math.round(seconds * hz) && bar.outcome(s) === 'playing'; i++) {
    s = bar.update(s, 1 / hz, holding(s, i / hz));
  }
  return s;
}

/** Zone centres over a few seconds, with the catch progress held so the round never ends. */
function zonePath(level: number, seed: number, seconds = 10) {
  let s = start(level, seed);
  const path = [s.center];
  for (let i = 0; i < seconds * 60; i++) {
    s = { ...bar.update(s, 1 / 60, false), prog: 0.5 };
    path.push(s.center);
  }
  return path;
}

const travel = (path: number[]) => path.slice(1).reduce((sum, c, i) => sum + Math.abs(c - path[i]!), 0);

describe('bar controls', () => {
  it('starts mid-bar with 30% progress', () => {
    expect(start()).toMatchObject({ pos: 0.5, vel: 0, prog: 0.3, center: 0.5 });
  });

  it('turns a marker drifting left at full speed to the right with one quick tap', () => {
    const drifting = { ...start(), pos: 0.6, vel: -0.57 };
    const tapped = run(bar.press(drifting).state, 0.05, 60, () => true);
    expect(tapped.vel).toBeGreaterThan(0);
    expect(tapped.pos).toBeGreaterThan(0.6);
  });

  it('carries the marker from the left wall to the right half with quick taps alone', () => {
    let s: BarState = { ...start(), pos: 0 };
    // Five taps a second, each touching the screen for 50 ms.
    for (let i = 0; i < 90; i++) {
      if (i % 12 === 0) s = bar.press(s).state;
      s = { ...bar.update(s, 1 / 60, i % 12 < 3), prog: 0.5 };
    }
    expect(s.pos).toBeGreaterThan(0.5);
  });

  it('moves right while held and drifts to the left wall when let go', () => {
    expect(run(start(), 0.5, 60, () => true).pos).toBeGreaterThan(0.6);
    const dropped = run(start(), 1.5, 60, () => false);
    expect(dropped).toMatchObject({ pos: 0, vel: 0 });
  });
});

describe('bar zone', () => {
  it('is small at level 1 and grows to its full size by level 6', () => {
    expect(start(1).zone).toBeCloseTo(0.18, 9);
    expect(start(6).zone).toBeCloseTo(0.3, 9);
    expect(start(20).zone).toBeCloseTo(0.3, 9);
  });

  it('darts around much more at level 1 than at level 6', () => {
    expect(travel(zonePath(1, 0.42, 30))).toBeGreaterThan(1.3 * travel(zonePath(6, 0.42, 30)));
  });

  it('takes a different path each round', () => {
    expect(zonePath(1, 0.1)).not.toEqual(zonePath(1, 0.9));
  });

  it.each([0, 0.25, 0.5, 0.75, 0.999])('stays on the track (seed %f)', (seed) => {
    const path = zonePath(1, seed, 30);
    expect(Math.min(...path)).toBeGreaterThanOrEqual(0.09 - 1e-9);
    expect(Math.max(...path)).toBeLessThanOrEqual(0.91 + 1e-9);
  });
});

describe('bar frame-rate independence', () => {
  it.each([30, 120])('behaves at %i Hz as it does at 60 Hz', (hz) => {
    const schedule: Policy = (_s, time) => time < 0.5 || (time >= 1 && time < 1.5);
    const reference = run(start(), 1.5, 60, schedule);
    const other = run(start(), 1.5, hz, schedule);
    for (const key of ['pos', 'vel', 'center', 'prog'] as const) expect(other[key]).toBeCloseTo(reference[key], 9);
  });
});

describe('winning and losing the bar', () => {
  it.each([1, 6])('is caught when the player tracks the zone (level %i)', (level) => {
    expect(bar.outcome(run(start(level), 60, 60, (s) => s.pos + s.vel * 0.2 < s.center))).toBe('caught');
  });

  it('escapes when the player never holds', () => {
    expect(bar.outcome(run(start(), 30, 60, () => false))).toBe('escaped');
  });
});
