import { BAD_SAVE_KEY, defaultSave, OLD_SAVE_KEY, parseSave, SAVE_KEY, type KeyValueStore, type SaveData } from './save';

/** Holds the id of the tab that is playing. */
export const TAB_KEY = 'zoshsFarm.tab';

/**
 * The save in the browser's storage. Only one tab plays at a time: opening the farm claims it, and a
 * tab that has lost its claim can no longer write, so it can never overwrite newer progress. (Two
 * worlds that both spend and earn cannot be merged the way fishing counts could.)
 */
export function createSaveSlot(store: KeyValueStore, tabId: string, newSeed: () => number = () => 1) {
  const owned = (): boolean => {
    try {
      const holder = store.getItem(TAB_KEY);
      return holder === null || holder === tabId;
    } catch {
      // No storage, so no other tab to clash with.
      return true;
    }
  };
  const put = (key: string, value: string): boolean => {
    try {
      store.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  };
  return {
    owned,
    /** Makes this the tab that plays, and reads the latest save. */
    claim(): SaveData {
      put(TAB_KEY, tabId);
      let raw: string | null = null;
      try {
        raw = store.getItem(SAVE_KEY);
      } catch {
        // Unreadable storage plays like an empty one.
      }
      if (raw === null) return defaultSave(newSeed());
      const save = parseSave(raw);
      if (!save) {
        put(BAD_SAVE_KEY, raw);
        return defaultSave(newSeed());
      }
      if (save.past && !save.me) {
        put(OLD_SAVE_KEY, raw);
        save.world.seed = newSeed();
      }
      return save;
    },
    /** False when another tab has taken over, or storage refused. */
    write: (save: SaveData): boolean => owned() && put(SAVE_KEY, JSON.stringify(save)),
  };
}

export type SaveSlot = ReturnType<typeof createSaveSlot>;
