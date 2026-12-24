import { FISH, WATER_NAMES, type FishId, type Rarity, type Water } from './fish';
import type { Angler } from './progress';

export interface CollectionEntry {
  id: FishId;
  caught: boolean;
  /** `???` until caught. */
  name: string;
  rarity: Rarity | null;
  count: number;
  /** Where it lives, shown even before it is caught, as a hint. */
  where: string;
}

export interface Collection {
  entries: CollectionEntry[];
  found: number;
  total: number;
}

/** One entry for every fish in `FISH`, so new fish appear without further work. */
export function collectionFor(angler: Angler): Collection {
  const entries = Object.values(FISH).map((fish): CollectionEntry => {
    const count = angler.caught[fish.id] ?? 0;
    const caught = count > 0;
    const where = (Object.keys(fish.odds) as Water[]).map((w) => WATER_NAMES[w]).join(', ');
    return { id: fish.id, caught, name: caught ? fish.name : '???', rarity: caught ? fish.rarity : null, count, where };
  });
  return { entries, found: entries.filter((e) => e.caught).length, total: entries.length };
}
