import type { FishId, Rarity } from './fish';

export type BirdId = 'duck' | 'robin' | 'chick' | 'goose' | 'owl' | 'flamingo' | 'heron' | 'peacock' | 'swan';
export type Biome = 'meadow' | 'town' | 'forest' | 'frost' | 'shore';
export type Taste = 'loves' | 'likes' | 'fine' | 'dislikes';

export interface BirdDef {
  id: BirdId;
  name: string;
  rarity: Rarity;
  /** Ride speed, as a multiple of walking speed. */
  speed: number;
  biomes: readonly Biome[];
  active: 'day' | 'night' | 'any';
  /** Fish not listed are `fine`. */
  tastes: Partial<Record<FishId, Exclude<Taste, 'fine'>>>;
  about: string;
}

export const BIRDS: Readonly<Record<BirdId, BirdDef>> = {
  duck: {
    id: 'duck', name: 'Pudding Duck', rarity: 'Common', speed: 1.4, biomes: ['meadow', 'shore'], active: 'any',
    tastes: { puff: 'loves', ginger: 'likes', eel: 'dislikes' }, about: 'Waddles with great purpose, mostly towards snacks.',
  },
  robin: {
    id: 'robin', name: 'Mitten Robin', rarity: 'Common', speed: 1.45, biomes: ['meadow', 'forest'], active: 'day',
    tastes: { ginger: 'loves', puff: 'likes', smelt: 'likes', deer: 'dislikes' }, about: 'Round, warm and always first up.',
  },
  chick: {
    id: 'chick', name: 'Snowbun Chick', rarity: 'Common', speed: 1.5, biomes: ['frost'], active: 'any',
    tastes: { smelt: 'loves', ginger: 'likes', santa: 'dislikes' }, about: 'Often mistaken for a snowball. Bounces like one too.',
  },
  goose: {
    id: 'goose', name: 'Jingle Goose', rarity: 'Uncommon', speed: 1.75, biomes: ['meadow', 'shore', 'town'], active: 'day',
    tastes: { santa: 'loves', puff: 'likes', tinsel: 'likes', smelt: 'dislikes' }, about: 'You will hear the bell before the honk.',
  },
  owl: {
    id: 'owl', name: 'Cocoa Owl', rarity: 'Uncommon', speed: 1.8, biomes: ['forest', 'meadow'], active: 'night',
    tastes: { tinsel: 'loves', smelt: 'likes', deer: 'likes', puff: 'dislikes' }, about: 'Marshmallow tummy. Knows every shortcut after dark.',
  },
  flamingo: {
    id: 'flamingo', name: 'Peppermint Flamingo', rarity: 'Rare', speed: 2.15, biomes: ['shore'], active: 'day',
    tastes: { eel: 'loves', santa: 'likes', koi: 'likes', ginger: 'dislikes' }, about: 'All stripes and strides.',
  },
  heron: {
    id: 'heron', name: 'Frost Heron', rarity: 'Rare', speed: 2.25, biomes: ['frost'], active: 'any',
    tastes: { deer: 'loves', tinsel: 'likes', smelt: 'likes', puff: 'dislikes' }, about: 'Very still, then suddenly very far away.',
  },
  peacock: {
    id: 'peacock', name: 'Stardust Peacock', rarity: 'Legendary', speed: 2.7, biomes: ['forest'], active: 'any',
    tastes: { koi: 'loves', tinsel: 'likes', deer: 'likes', puff: 'dislikes' }, about: 'A tail full of tiny constellations.',
  },
  swan: {
    id: 'swan', name: 'Aurora Swan', rarity: 'Legendary', speed: 2.9, biomes: ['frost'], active: 'night',
    tastes: { star: 'loves', koi: 'likes', deer: 'likes', ginger: 'dislikes' }, about: 'The northern lights, if they could glide.',
  },
};

export const BIRD_IDS = Object.keys(BIRDS) as BirdId[];

/** How often each rarity turns up, among the birds that could. */
const SPAWN_WEIGHT: Record<Rarity, number> = { Common: 60, Uncommon: 27, Rare: 10, Legendary: 3 };

export const BIRD_XP: Record<Rarity, number> = { Common: 15, Uncommon: 30, Rare: 60, Legendary: 120 };

/** Chance of making friends with a fish it is `fine` with, no scares, on a first meeting. */
const BASE_CHANCE: Record<Rarity, number> = { Common: 0.55, Uncommon: 0.4, Rare: 0.25, Legendary: 0.12 };
const TASTE_BONUS: Record<Taste, number> = { loves: 0.4, likes: 0.2, fine: 0, dislikes: -0.2 };
const SCARE_COST = 0.08;
/** Every earlier meal it had from you helps, so patience always pays off in the end. */
const FAMILIAR_BONUS = 0.08;

export function tasteFor(bird: BirdId, fish: FishId): Taste {
  return BIRDS[bird].tastes[fish] ?? 'fine';
}

export function favouriteOf(bird: BirdId): FishId {
  return (Object.entries(BIRDS[bird].tastes) as [FishId, Taste][]).find(([, taste]) => taste === 'loves')![0];
}

/** Between 0.05 and 0.98. `meals` counts earlier fish this kind of bird has eaten from the player. */
export function befriendChance(bird: BirdId, fish: FishId, scares = 0, meals = 0): number {
  const chance =
    BASE_CHANCE[BIRDS[bird].rarity] + TASTE_BONUS[tasteFor(bird, fish)] - scares * SCARE_COST + meals * FAMILIAR_BONUS;
  return Math.min(0.98, Math.max(0.05, chance));
}

/** `roll` is a random number in [0, 1). Null when no bird lives there at that time. */
export function pickBird(roll: number, biome: Biome, night: boolean): BirdDef | null {
  const could = Object.values(BIRDS).filter(
    (b) => b.biomes.includes(biome) && (b.active === 'any' || (b.active === 'night') === night),
  );
  const total = could.reduce((sum, b) => sum + SPAWN_WEIGHT[b.rarity], 0);
  let upTo = 0;
  for (const bird of could) {
    upTo += SPAWN_WEIGHT[bird.rarity];
    if (roll < upTo / total) return bird;
  }
  return could.at(-1) ?? null;
}
