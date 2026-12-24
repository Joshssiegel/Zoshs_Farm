import { describe, expect, it } from 'vitest';
import { catchResult, levelFor, totalCatches } from '../src/logic/progress';

describe('levelFor', () => {
  it('starts at 1 and goes up every 60 XP', () => {
    expect([0, 59, 60, 179, 180].map(levelFor)).toEqual([1, 1, 2, 3, 4]);
  });
});

describe('catchResult', () => {
  it('works out the XP and count without changing the angler', () => {
    const angler = { xp: 0, caught: {} };
    expect(catchResult(angler, 'santa')).toEqual({ xp: 20, count: 1, levelUp: false });
    expect(angler).toEqual({ xp: 0, caught: {} });
  });

  it('flags a level up when XP crosses 60', () => {
    expect(catchResult({ xp: 50, caught: { puff: 5 } }, 'puff')).toEqual({ xp: 60, count: 6, levelUp: true });
  });

  it('totals catches across fish', () => {
    expect(totalCatches({ xp: 0, caught: { puff: 5, deer: 2 } })).toBe(7);
  });
});
