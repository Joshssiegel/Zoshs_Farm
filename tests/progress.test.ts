import { describe, expect, it } from 'vitest';
import { levelFor, recordCatch, totalCatches } from '../src/logic/progress';
import { defaultSave } from '../src/state/save';

describe('levelFor', () => {
  it('starts at 1 and goes up every 60 XP', () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(59)).toBe(1);
    expect(levelFor(60)).toBe(2);
    expect(levelFor(179)).toBe(3);
    expect(levelFor(180)).toBe(4);
  });
});

describe('recordCatch', () => {
  it('adds the fish XP and counts the catch without changing the old save', () => {
    const before = defaultSave();
    const result = recordCatch(before, 'santa');
    expect(result.save.xp).toBe(20);
    expect(result.save.caught).toEqual({ santa: 1 });
    expect(result.count).toBe(1);
    expect(result.levelUp).toBe(false);
    expect(before).toEqual(defaultSave());
  });

  it('flags a level up when XP crosses 60', () => {
    const save = { ...defaultSave(), xp: 50, caught: { puff: 5 } };
    const result = recordCatch(save, 'puff');
    expect(result).toMatchObject({ count: 6, levelUp: true });
    expect(result.save.xp).toBe(60);
  });

  it('totals catches across fish', () => {
    expect(totalCatches({ ...defaultSave(), caught: { puff: 5, deer: 2 } })).toBe(7);
    expect(totalCatches(defaultSave())).toBe(0);
  });
});
