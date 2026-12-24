import { describe, expect, it } from 'vitest';
import { canOpenCollection, collectionFor } from '../src/logic/collection';
import { defaultSave } from '../src/state/save';

describe('collectionFor', () => {
  it('lists every fish with its name hidden when nothing is caught', () => {
    expect(collectionFor(defaultSave())).toEqual({
      entries: [
        { id: 'puff', caught: false, name: '???', rarity: null, count: 0 },
        { id: 'santa', caught: false, name: '???', rarity: null, count: 0 },
        { id: 'deer', caught: false, name: '???', rarity: null, count: 0 },
      ],
      found: 0,
      total: 3,
    });
  });

  it('shows name, rarity and count for caught fish and counts them as found', () => {
    const result = collectionFor({ ...defaultSave(), caught: { santa: 4, deer: 0 } });
    expect(result.entries[1]).toEqual({ id: 'santa', caught: true, name: 'Jolly Claus Cod', rarity: 'Uncommon', count: 4 });
    expect(result.entries[2]).toEqual({ id: 'deer', caught: false, name: '???', rarity: null, count: 0 });
    expect(result).toMatchObject({ found: 1, total: 3 });
  });

  it('reports a full collection', () => {
    const result = collectionFor({ ...defaultSave(), caught: { puff: 1, santa: 2, deer: 3 } });
    expect(result.entries.map((e) => e.name)).toEqual(['Humbug Puffer', 'Jolly Claus Cod', 'Antlerfin']);
    expect(result).toMatchObject({ found: 3, total: 3 });
  });
});

describe('canOpenCollection', () => {
  it('allows it only between rounds', () => {
    expect(canOpenCollection('idle')).toBe(true);
    expect(canOpenCollection('escaped')).toBe(true);
    expect(canOpenCollection('casting')).toBe(false);
    expect(canOpenCollection('waiting')).toBe(false);
    expect(canOpenCollection('bite')).toBe(false);
    expect(canOpenCollection('minigame')).toBe(false);
    expect(canOpenCollection('caught')).toBe(false);
  });
});
