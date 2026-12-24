import { describe, expect, it } from 'vitest';
import { MECHANICS } from '../src/logic/mechanics';
import type { BarState } from '../src/logic/mechanics/bar';

const bar = MECHANICS.bar;

function run(seconds: number, hz: number, holding: (s: BarState, time: number) => boolean) {
  let s = bar.create(1);
  for (let i = 0; i < Math.round(seconds * hz) && bar.outcome(s) === 'playing'; i++) {
    s = bar.update(s, 1 / hz, holding(s, i / hz));
  }
  return s;
}

describe('bar mechanic', () => {
  it('starts mid-bar with 30% progress', () => {
    expect(bar.create(1)).toMatchObject({ pos: 0.5, vel: 0, prog: 0.3, zone: 0.26, center: 0.5 });
  });

  it('matches the prototype frame by frame at 60 Hz', () => {
    // vel = (0 + 2.2/60) * .95; pos = .5 + vel/60; inside the zone, so prog = .3 + .22/60
    const one = run(1 / 60, 60, () => true);
    expect(one.vel).toBeCloseTo(0.03483333, 7);
    expect(one.pos).toBeCloseTo(0.50058056, 7);
    expect(one.center).toBeCloseTo(0.505553, 5);
    expect(one.prog).toBeCloseTo(0.30366667, 7);
    const two = run(2 / 60, 60, () => true);
    expect(two.vel).toBeCloseTo(0.067925, 7);
    expect(two.pos).toBeCloseTo(0.50171264, 7);
  });
});

describe('bar frame-rate independence', () => {
  it.each([30, 120])('behaves at %i Hz as it does at 60 Hz', (hz) => {
    const schedule = (_s: BarState, time: number) => time < 0.5 || (time >= 1 && time < 1.5);
    const reference = run(2, 60, schedule);
    const other = run(2, hz, schedule);
    expect(other.pos).toBeCloseTo(reference.pos, 9);
    expect(other.vel).toBeCloseTo(reference.vel, 9);
    expect(other.prog).toBeCloseTo(reference.prog, 9);
  });
});

describe('winning and losing the bar', () => {
  it.each([30, 60, 120])('is caught when the player tracks the zone (%i Hz)', (hz) => {
    const s = run(30, hz, (s) => s.pos + s.vel * 0.2 < s.center);
    expect(bar.outcome(s)).toBe('caught');
  });

  it('escapes when the player never holds', () => {
    expect(bar.outcome(run(30, 60, () => false))).toBe('escaped');
  });

  it('stops at the wall', () => {
    const s = run(2, 60, () => false);
    expect(s.pos).toBe(0);
    expect(s.vel).toBe(0);
  });
});
