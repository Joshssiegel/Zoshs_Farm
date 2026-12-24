import { describe, expect, it } from 'vitest';
import { addPlayer } from '../src/state/save';
import { createSaveSlot } from '../src/state/saveSlot';
import { memoryStore } from './helpers';

describe('two tabs on one farm', () => {
  it('lets only the tab that opened last write', () => {
    const store = memoryStore();
    const a = createSaveSlot(store, 'a');
    const b = createSaveSlot(store, 'b');
    const mine = a.claim();
    addPlayer(mine, 'Josh', 'pine').coins = 100;
    expect(a.write(mine)).toBe(true);

    const theirs = b.claim();
    theirs.world.players.p1!.coins = 250;
    expect(b.write(theirs)).toBe(true);
    expect(a.owned()).toBe(false);
    expect(a.write(mine)).toBe(false);
    expect(b.claim().world.players.p1!.coins).toBe(250);
  });

  it('picks up the latest progress when a tab takes the farm back', () => {
    const store = memoryStore();
    const a = createSaveSlot(store, 'a');
    const b = createSaveSlot(store, 'b');
    a.claim();
    const theirs = b.claim();
    addPlayer(theirs, 'Josh', 'pine').coins = 77;
    b.write(theirs);
    expect(a.claim().world.players.p1!.coins).toBe(77);
    expect(b.owned()).toBe(false);
  });
});
