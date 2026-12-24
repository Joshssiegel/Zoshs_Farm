import type { FishId } from '../logic/fish';

export interface Settings {
  night: boolean;
  muted: boolean;
}

export interface SaveData {
  version: 1;
  xp: number;
  caught: Partial<Record<FishId, number>>;
  settings: Settings;
}

/** The part of `localStorage` the save needs. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SAVE_KEY = 'zoshsFarm.save';

export function defaultSave(): SaveData {
  return { version: 1, xp: 0, caught: {}, settings: { night: false, muted: false } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): boolean {
  return Number.isInteger(value) && (value as number) >= 0;
}

function isSaveData(data: unknown): data is SaveData {
  return (
    isObject(data) &&
    data.version === 1 &&
    isCount(data.xp) &&
    isObject(data.caught) &&
    Object.values(data.caught).every(isCount) &&
    isObject(data.settings) &&
    typeof data.settings.night === 'boolean' &&
    typeof data.settings.muted === 'boolean'
  );
}

/** The stored save, or null when there is none that can be read. */
export function readSave(store: KeyValueStore): SaveData | null {
  try {
    const raw = store.getItem(SAVE_KEY);
    const data: unknown = raw === null ? null : JSON.parse(raw);
    return isSaveData(data) ? data : null;
  } catch {
    return null;
  }
}

export function loadSave(store: KeyValueStore): SaveData {
  return readSave(store) ?? defaultSave();
}

export function writeSave(store: KeyValueStore, save: SaveData): boolean {
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function updateSettings(save: SaveData, changes: Partial<Settings>): SaveData {
  return { ...save, settings: { ...save.settings, ...changes } };
}
