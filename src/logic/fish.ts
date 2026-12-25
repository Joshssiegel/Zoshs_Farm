import type { MechanicId } from './mechanics';

export type FishId = 'puff' | 'santa' | 'deer' | 'ginger' | 'tinsel' | 'koi' | 'smelt' | 'eel' | 'star';
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Legendary';

/** The bodies of water, each with its own fish. */
export type Water = 'pond' | 'river' | 'lake';

export const WATER_NAMES: Readonly<Record<Water, string>> = {
  pond: 'Home pond',
  river: 'River & shore',
  lake: 'Frost lake',
};

export interface FishDef {
  id: FishId;
  name: string;
  rarity: Rarity;
  xp: number;
  mechanic: MechanicId;
  how: string;
  /** Percentage chance of being the fish that bites, for each water it lives in. */
  odds: Partial<Record<Water, { day: number; night: number }>>;
}

const HOW: Record<MechanicId, string> = {
  timing: 'Tap when the marker is in the green. 3 hits lands it.',
  bar: 'Tap or hold to go right. It drifts left. Stay in the green.',
  rhythm: 'Tap as each bell crosses the line. No misses!',
  peal: 'Fast bells! Tap each on the line. No misses!',
};

/**
 * In rarity order within each water, which is the order a roll is read in. Common fish are timing,
 * uncommon ones bells, rare ones the bar, and the legend has a faster peal of bells.
 */
export const FISH: Readonly<Record<FishId, FishDef>> = {
  puff: {
    id: 'puff', name: 'Humbug Puffer', rarity: 'Common', xp: 10, mechanic: 'timing', how: HOW.timing,
    odds: { pond: { day: 58, night: 35 } },
  },
  santa: {
    id: 'santa', name: 'Jolly Claus Cod', rarity: 'Uncommon', xp: 20, mechanic: 'rhythm', how: HOW.rhythm,
    odds: { pond: { day: 30, night: 30 } },
  },
  ginger: {
    id: 'ginger', name: 'Gingersnap Carp', rarity: 'Common', xp: 10, mechanic: 'timing', how: HOW.timing,
    odds: { river: { day: 56, night: 40 } },
  },
  tinsel: {
    id: 'tinsel', name: 'Tinsel Trout', rarity: 'Uncommon', xp: 20, mechanic: 'rhythm', how: HOW.rhythm,
    odds: { river: { day: 32, night: 34 } },
  },
  koi: {
    id: 'koi', name: 'Mistletoe Koi', rarity: 'Rare', xp: 50, mechanic: 'bar', how: HOW.bar,
    odds: { river: { day: 12, night: 26 } },
  },
  smelt: {
    id: 'smelt', name: 'Snowflake Smelt', rarity: 'Common', xp: 12, mechanic: 'timing', how: HOW.timing,
    odds: { lake: { day: 50, night: 36 } },
  },
  eel: {
    id: 'eel', name: 'Candy Cane Eel', rarity: 'Uncommon', xp: 25, mechanic: 'rhythm', how: HOW.rhythm,
    odds: { lake: { day: 34, night: 30 } },
  },
  deer: {
    id: 'deer', name: 'Antlerfin', rarity: 'Rare', xp: 50, mechanic: 'bar', how: HOW.bar,
    odds: { pond: { day: 12, night: 35 }, lake: { day: 11, night: 20 } },
  },
  star: {
    id: 'star', name: 'Starlight Sturgeon', rarity: 'Legendary', xp: 100, mechanic: 'peal', how: HOW.peal,
    odds: { lake: { day: 5, night: 14 } },
  },
};

export const FISH_IDS = Object.keys(FISH) as FishId[];

export function isFish(id: string): id is FishId {
  return Object.hasOwn(FISH, id);
}

/** `roll` is a random number in [0, 1). */
export function pickFish(roll: number, night: boolean, water: Water = 'pond'): FishDef {
  const all = Object.values(FISH).filter((f) => f.odds[water]);
  const weight = (f: FishDef) => f.odds[water]![night ? 'night' : 'day'];
  const total = all.reduce((sum, f) => sum + weight(f), 0);
  let upTo = 0;
  for (const fish of all) {
    upTo += weight(fish);
    if (roll < upTo / total) return fish;
  }
  return all[all.length - 1]!;
}
