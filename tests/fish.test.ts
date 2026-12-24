import { describe, expect, it } from 'vitest';
import { FISH, pickFish } from '../src/logic/fish';

describe('pickFish by day', () => {
  it('splits the roll 58% common, 30% uncommon, 12% rare', () => {
    const at = (roll: number) => pickFish(roll, false).rarity;
    expect(at(0)).toBe('Common');
    expect(at(0.5799)).toBe('Common');
    expect(at(0.58)).toBe('Uncommon');
    expect(at(0.8799)).toBe('Uncommon');
    expect(at(0.88)).toBe('Rare');
    expect(at(0.999999)).toBe('Rare');
  });
});

describe('pickFish at night', () => {
  it('splits the roll 35% common, 30% uncommon, 35% rare', () => {
    const at = (roll: number) => pickFish(roll, true).rarity;
    expect(at(0)).toBe('Common');
    expect(at(0.3499)).toBe('Common');
    expect(at(0.35)).toBe('Uncommon');
    expect(at(0.6499)).toBe('Uncommon');
    expect(at(0.65)).toBe('Rare');
    expect(at(0.999999)).toBe('Rare');
  });
});

describe('every water', () => {
  it.each(['pond', 'river', 'lake'] as const)('%s odds add up to 100, by day and by night', (water) => {
    for (const time of ['day', 'night'] as const) {
      expect(Object.values(FISH).reduce((sum, f) => sum + (f.odds[water]?.[time] ?? 0), 0)).toBe(100);
    }
  });
});
