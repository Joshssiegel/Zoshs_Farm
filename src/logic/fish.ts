import type { MechanicId } from './mechanics';

export type FishId = 'puff' | 'santa' | 'deer';
export type Rarity = 'Common' | 'Uncommon' | 'Rare';

export interface FishDef {
  id: FishId;
  name: string;
  rarity: Rarity;
  xp: number;
  mechanic: MechanicId;
  how: string;
  /** Percentage chance of being the fish that bites. */
  odds: { day: number; night: number };
}

export const FISH: Readonly<Record<FishId, FishDef>> = {
  puff: {
    id: 'puff', name: 'Humbug Puffer', rarity: 'Common', xp: 10, mechanic: 'timing',
    how: 'Tap when the marker is in the green. 3 hits lands it.',
    odds: { day: 58, night: 35 },
  },
  santa: {
    id: 'santa', name: 'Jolly Claus Cod', rarity: 'Uncommon', xp: 20, mechanic: 'bar',
    how: 'Hold to push right, let go to drift left. Stay in the green.',
    odds: { day: 30, night: 30 },
  },
  deer: {
    id: 'deer', name: 'Antlerfin', rarity: 'Rare', xp: 50, mechanic: 'rhythm',
    how: 'Tap each bell as it crosses the line. Land 5 of 8.',
    odds: { day: 12, night: 35 },
  },
};

/** `roll` is a random number in [0, 1). */
export function pickFish(roll: number, night: boolean): FishDef {
  const all = Object.values(FISH);
  const weight = (f: FishDef) => (night ? f.odds.night : f.odds.day);
  const total = all.reduce((sum, f) => sum + weight(f), 0);
  let upTo = 0;
  for (const fish of all) {
    upTo += weight(fish);
    if (roll < upTo / total) return fish;
  }
  return all[all.length - 1]!;
}
