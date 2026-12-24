import { describe, expect, it } from 'vitest';
import { recordCatch } from '../src/logic/progress';
import { SAVE_KEY, updateSettings, type KeyValueStore, type SaveData } from '../src/state/save';
import { createSaveSlot } from '../src/state/saveSlot';
import { memoryStore } from './helpers';

const catching = (id: 'puff' | 'santa' | 'deer') => (save: SaveData) => recordCatch(save, id);
const setting = (changes: { night?: boolean; muted?: boolean }) => (save: SaveData) => ({
  save: updateSettings(save, changes),
});
const stored = (store: KeyValueStore) => JSON.parse(store.getItem(SAVE_KEY)!);

/** Two tabs: each has its own slot on the same storage. */
function twoTabs(store = memoryStore()) {
  return { store, a: createSaveSlot(store), b: createSaveSlot(store) };
}

describe('two tabs on one save', () => {
  it('keeps a catch from tab A when tab B then mutes without having heard of it', () => {
    const { store, a, b } = twoTabs();
    a.apply(catching('puff'));
    b.apply(setting({ muted: true }));
    expect(stored(store)).toEqual({ version: 1, xp: 10, caught: { puff: 1 }, settings: { night: false, muted: true } });
    expect(b.current.xp).toBe(10);
  });

  it('keeps the mute from tab B when tab A then records a catch', () => {
    const { store, a, b } = twoTabs();
    b.apply(setting({ muted: true }));
    a.apply(catching('deer'));
    expect(stored(store)).toEqual({ version: 1, xp: 50, caught: { deer: 1 }, settings: { night: false, muted: true } });
  });

  it('adds catches from both tabs together, and counts them for the catch card', () => {
    const { store, a, b } = twoTabs();
    a.apply(catching('puff'));
    const second = b.apply(catching('puff'));
    expect(second.count).toBe(2);
    a.apply(catching('santa'));
    expect(stored(store)).toMatchObject({ xp: 40, caught: { puff: 2, santa: 1 } });
  });

  it('takes in the other tab on refresh', () => {
    const { a, b } = twoTabs();
    a.apply(catching('santa'));
    a.apply(setting({ night: true }));
    expect(b.refresh()).toEqual({ version: 1, xp: 20, caught: { santa: 1 }, settings: { night: true, muted: false } });
  });

  it('keeps the same object when storage says nothing new', () => {
    const { a } = twoTabs();
    a.apply(catching('puff'));
    const before = a.current;
    expect(a.refresh()).toBe(before);
  });

  it('does not touch storage for a step that leaves the save alone', () => {
    const { a, store } = twoTabs();
    const step = a.apply((save) => ({ save, events: 7 }));
    expect(step.events).toBe(7);
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('storage that has gone bad', () => {
  const PROGRESS = { version: 1, xp: 10, caught: { puff: 1 }, settings: { night: false, muted: false } };

  it.each([
    ['cleared', null],
    ['corrupt', '{oops'],
    ['from an unknown version', '{"version":2}'],
  ])('keeps the progress in memory when storage is %s', (_label, raw) => {
    let value: string | null = null;
    const store = { getItem: () => value, setItem: (_k: string, v: string) => void (value = v) };
    const slot = createSaveSlot(store);
    slot.apply(catching('puff'));
    value = raw;
    expect(slot.refresh()).toEqual(PROGRESS);
  });

  it('keeps higher counts when another tab starts again from nothing', () => {
    const store = memoryStore();
    const slot = createSaveSlot(store);
    slot.apply(catching('puff'));
    store.setItem(SAVE_KEY, '{"version":1,"xp":0,"caught":{},"settings":{"night":true,"muted":false}}');
    expect(slot.refresh()).toEqual({ ...PROGRESS, settings: { night: true, muted: false } });
  });

  it('stays playable when every call throws', () => {
    const fail = () => {
      throw new Error('denied');
    };
    const slot = createSaveSlot({ getItem: fail, setItem: fail });
    slot.apply(catching('puff'));
    slot.apply(setting({ muted: true }));
    slot.apply(catching('puff'));
    expect(slot.refresh()).toEqual({ version: 1, xp: 20, caught: { puff: 2 }, settings: { night: false, muted: true } });
  });

  it('does not let old stored settings undo changes it could not write', () => {
    const old = '{"version":1,"xp":10,"caught":{"puff":1},"settings":{"night":false,"muted":false}}';
    const slot = createSaveSlot({
      getItem: () => old,
      setItem: () => {
        throw new Error('quota');
      },
    });
    slot.apply(setting({ muted: true }));
    slot.apply(catching('puff'));
    expect(slot.current).toEqual({ version: 1, xp: 20, caught: { puff: 2 }, settings: { night: false, muted: true } });
  });
});
