import type { SaveData } from '../state/save';
import { FISH, type FishId, type Rarity } from './fish';
import { isBetweenRounds, type Fishing } from './fishing';

export interface CollectionEntry {
  id: FishId;
  caught: boolean;
  /** `???` until caught. */
  name: string;
  rarity: Rarity | null;
  count: number;
}

export interface Collection {
  entries: CollectionEntry[];
  found: number;
  total: number;
}

/** One entry for every fish in `FISH`, so new fish appear without further work. */
export function collectionFor(save: SaveData): Collection {
  const entries = Object.values(FISH).map((fish): CollectionEntry => {
    const count = save.caught[fish.id] ?? 0;
    const caught = count > 0;
    return { id: fish.id, caught, name: caught ? fish.name : '???', rarity: caught ? fish.rarity : null, count };
  });
  return { entries, found: entries.filter((e) => e.caught).length, total: entries.length };
}

/** Only between rounds, so opening it can never cost a catch. */
export function canOpenCollection(phase: Fishing['phase']): boolean {
  return isBetweenRounds(phase);
}
