import type { FishId } from '../logic/fish';
import { loadSave, readSave, writeSave, type KeyValueStore, type SaveData, type Settings } from './save';

/**
 * Combines this tab's save with the stored one. XP and catch counts only ever grow, so the higher
 * of each is right. Returns `mine` itself when there is nothing new.
 */
function merge(mine: SaveData, stored: SaveData, settings: Settings): SaveData {
  const caught = { ...mine.caught };
  for (const [id, count] of Object.entries(stored.caught) as [FishId, number][]) {
    caught[id] = Math.max(caught[id] ?? 0, count);
  }
  const xp = Math.max(mine.xp, stored.xp);
  const same =
    xp === mine.xp &&
    Object.entries(caught).every(([id, count]) => mine.caught[id as FishId] === count) &&
    settings.night === mine.settings.night &&
    settings.muted === mine.settings.muted;
  return same ? mine : { version: 1, xp, caught, settings };
}

/** The save as one tab holds it, kept in step with other tabs that share the storage. */
export function createSaveSlot(store: KeyValueStore) {
  let current = loadSave(store);
  /** The last write failed, so the stored settings are older than ours. */
  let unsaved = false;

  /** Takes in anything newer in storage. Missing or unreadable storage changes nothing. */
  const refresh = (): SaveData => {
    const stored = readSave(store);
    if (stored) current = merge(current, stored, unsaved ? current.settings : stored.settings);
    return current;
  };

  return {
    get current() {
      return current;
    },
    refresh,
    /**
     * Runs a pure step on the save. A step that changes it is run again on the latest stored data,
     * so a tab that has fallen behind cannot overwrite newer progress.
     */
    apply<T extends { save: SaveData }>(step: (save: SaveData) => T): T {
      const before = current;
      let result = step(before);
      if (result.save === before) return result;
      if (refresh() !== before) result = step(current);
      current = result.save;
      unsaved = !writeSave(store, current);
      return result;
    },
  };
}
