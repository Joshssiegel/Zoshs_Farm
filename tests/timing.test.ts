import { describe, expect, it } from 'vitest';
import { MECHANICS } from '../src/logic/mechanics';

const timing = MECHANICS.timing;

describe('timing mechanic', () => {
  it('starts with the marker in the middle and a .26 zone', () => {
    expect(timing.create(1, () => 0)).toMatchObject({ pos: 0.5, center: 0.5, zone: 0.26, hits: 0, misses: 0 });
    expect(timing.outcome(timing.create(1, () => 0))).toBe('playing');
  });

  it('sweeps the marker as .5 + .5 sin(2.6 t)', () => {
    let s = timing.create(1, () => 0);
    for (let i = 0; i < 36; i++) s = timing.update(s, 1 / 60, false);
    // t = 0.6, sin(1.56) = 0.999942
    expect(s.pos).toBeCloseTo(0.999971, 5);
  });

  it('counts a hit in the green and a miss outside it', () => {
    const hit = timing.press(timing.create(1, () => 0));
    expect(hit.state.hits).toBe(1);
    expect(hit.events).toEqual([{ type: 'hit', hits: 1 }]);
    let s = hit.state;
    for (let i = 0; i < 36; i++) s = timing.update(s, 1 / 60, false);
    const miss = timing.press(s);
    expect(miss.state).toMatchObject({ hits: 1, misses: 1 });
    expect(miss.events).toEqual([{ type: 'miss' }]);
  });

  it('is caught on the third hit', () => {
    let s = timing.create(1, () => 0);
    for (let i = 0; i < 2; i++) s = timing.press(s).state;
    expect(timing.outcome(s)).toBe('playing');
    expect(timing.outcome(timing.press(s).state)).toBe('caught');
  });

  it('escapes on the third miss', () => {
    let s = timing.create(1, () => 0);
    for (let i = 0; i < 36; i++) s = timing.update(s, 1 / 60, false);
    for (let i = 0; i < 2; i++) s = timing.press(s).state;
    expect(timing.outcome(s)).toBe('playing');
    expect(timing.outcome(timing.press(s).state)).toBe('escaped');
  });
});
