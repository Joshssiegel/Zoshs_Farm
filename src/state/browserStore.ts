import type { KeyValueStore } from './save';

/**
 * `localStorage`, looked up on every call: in some private modes even reading the property throws.
 * `loadSave` and `writeSave` catch whatever this throws.
 */
export const browserStore: KeyValueStore = {
  getItem: (key) => globalThis.localStorage.getItem(key),
  setItem: (key, value) => globalThis.localStorage.setItem(key, value),
};
