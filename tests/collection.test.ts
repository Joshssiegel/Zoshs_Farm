import { describe, expect, it } from 'vitest';
import { collectionFor } from '../src/logic/collection';
import { FISH_IDS } from '../src/logic/fish';

describe('collectionFor', () => {
  it('lists every fish with its name hidden, but where it lives shown, when nothing is caught', () => {
    const { entries, found, total } = collectionFor({ xp: 0, caught: {} });
    expect(entries.map((e) => e.id)).toEqual(FISH_IDS);
    expect(entries.every((e) => e.name === '???' && e.rarity === null && e.count === 0)).toBe(true);
    expect(entries[0]!.where).toBe('Home pond');
    expect(entries.find((e) => e.id === 'deer')!.where).toBe('Home pond, Frost lake');
    expect({ found, total }).toEqual({ found: 0, total: 9 });
  });

  it('shows name, rarity and count for caught fish and counts them as found', () => {
    const result = collectionFor({ xp: 0, caught: { santa: 4, deer: 0 } });
    expect(result.entries.find((e) => e.id === 'santa')).toMatchObject({ caught: true, name: 'Jolly Claus Cod', rarity: 'Uncommon', count: 4 });
    expect(result.entries.find((e) => e.id === 'deer')).toMatchObject({ caught: false, name: '???', rarity: null });
    expect(result.found).toBe(1);
  });
});
