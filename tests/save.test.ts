import { describe, expect, it } from 'vitest';
import { defaultSave, loadSave, SAVE_KEY, updateSettings, writeSave } from '../src/state/save';
import { memoryStore } from './helpers';

const FRESH = { version: 1, xp: 0, caught: {}, settings: { night: false, muted: false } };

describe('loadSave', () => {
  it('gives a fresh save when nothing is stored', () => {
    expect(loadSave(memoryStore())).toEqual(FRESH);
  });
});

describe('writeSave', () => {
  it('round-trips through storage', () => {
    const store = memoryStore();
    const save = { version: 1 as const, xp: 80, caught: { puff: 3, deer: 1 }, settings: { night: true, muted: true } };
    expect(writeSave(store, save)).toBe(true);
    expect(loadSave(store)).toEqual({
      version: 1, xp: 80, caught: { puff: 3, deer: 1 }, settings: { night: true, muted: true },
    });
  });
});

describe('loadSave with bad data', () => {
  const good = { version: 1, xp: 10, caught: { puff: 1 }, settings: { night: false, muted: false } };
  it.each([
    ['not JSON', '{oops'],
    ['null', 'null'],
    ['a number', '42'],
    ['an array', '[]'],
    ['an empty object', '{}'],
    ['an unknown version', JSON.stringify({ ...good, version: 2 })],
    ['no version', JSON.stringify({ xp: 10, caught: {} })],
    ['text for XP', JSON.stringify({ ...good, xp: '10' })],
    ['negative XP', JSON.stringify({ ...good, xp: -5 })],
    ['null catches', JSON.stringify({ ...good, caught: null })],
    ['a list of catches', JSON.stringify({ ...good, caught: [1] })],
    ['a text count', JSON.stringify({ ...good, caught: { puff: 'lots' } })],
    ['a fractional count', JSON.stringify({ ...good, caught: { puff: 1.5 } })],
    ['no settings', JSON.stringify({ ...good, settings: undefined })],
    ['a text setting', JSON.stringify({ ...good, settings: { night: 'yes', muted: false } })],
  ])('falls back to a fresh save for %s', (_label, raw) => {
    expect(loadSave(memoryStore({ [SAVE_KEY]: raw }))).toEqual(FRESH);
  });
});

describe('storage that throws', () => {
  const broken = {
    getItem: (): string | null => { throw new Error('denied'); },
    setItem: (): void => { throw new Error('quota'); },
  };
  it('loads a fresh save', () => {
    expect(loadSave(broken)).toEqual(FRESH);
  });
  it('reports a failed write without throwing', () => {
    expect(writeSave(broken, { version: 1, xp: 0, caught: {}, settings: { night: false, muted: false } })).toBe(false);
  });
});

describe('updateSettings', () => {
  it('changes only the settings given, without touching the old save', () => {
    const before = defaultSave();
    expect(updateSettings(before, { night: true }).settings).toEqual({ night: true, muted: false });
    expect(before.settings.night).toBe(false);
  });
});
