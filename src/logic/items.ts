import { FISH, isFish, type FishId, type Rarity } from './fish';

export type MaterialId = 'wood' | 'stone' | 'berry' | 'fluff' | 'crystal' | 'ember';
export type FoodId = 'cocoa' | 'gingerbread' | 'jam' | 'stew';
export type FurnitureId =
  | 'rug' | 'lamp' | 'table' | 'chair' | 'plant' | 'shelf' | 'fishbowl' | 'stove' | 'perch' | 'festive' | 'sofa'
  | 'fence' | 'lantern' | 'flowers' | 'snowman' | 'birdbath';
export type ItemId = FishId | MaterialId | FoodId | FurnitureId;
export type Bag = Partial<Record<ItemId, number>>;

interface Basic {
  name: string;
  /** What a shop pays for one. */
  value: number;
  about: string;
}

export const MATERIALS: Readonly<Record<MaterialId, Basic>> = {
  wood: { name: 'Wood', value: 3, about: 'From trees. Smells of pine.' },
  stone: { name: 'Stone', value: 4, about: 'From rocks, mostly near the quarry.' },
  berry: { name: 'Snowberry', value: 4, about: 'Picked from bushes. A small snack too.' },
  fluff: { name: 'Fluff', value: 7, about: 'What a grump leaves behind once cheered up.' },
  crystal: { name: 'Frost crystal', value: 16, about: 'Grows in Frostwood, in the far north.' },
  ember: { name: 'Ember heart', value: 80, about: 'The warm middle of a very big grump.' },
};

export const FOODS: Readonly<Record<FoodId, Basic & { hearts: number }>> = {
  cocoa: { name: 'Hot cocoa', value: 8, hearts: 2, about: 'With a marshmallow, naturally.' },
  gingerbread: { name: 'Gingerbread', value: 12, hearts: 3, about: 'Politely waves before you eat it.' },
  jam: { name: 'Berry jam', value: 18, hearts: 3, about: 'Snowberries, slowly simmered.' },
  stew: { name: 'Fisher stew', value: 26, hearts: 6, about: 'Warms you to the toes.' },
};

export interface FurnitureDef extends Basic {
  /** Tiles it covers. */
  w: number;
  h: number;
  solid: boolean;
  where: 'in' | 'out' | 'any';
  glows?: boolean;
}

export const FURNITURE: Readonly<Record<FurnitureId, FurnitureDef>> = {
  rug: { name: 'Woven rug', value: 20, w: 3, h: 2, solid: false, where: 'in', about: 'Soft under socks.' },
  lamp: { name: 'Paper lamp', value: 22, w: 1, h: 1, solid: true, where: 'in', glows: true, about: 'A warm little glow.' },
  table: { name: 'Pine table', value: 20, w: 2, h: 1, solid: true, where: 'any', about: 'Room for two mugs.' },
  chair: { name: 'Pine chair', value: 10, w: 1, h: 1, solid: true, where: 'any', about: 'Goes with the table.' },
  sofa: { name: 'Squashy sofa', value: 45, w: 2, h: 1, solid: true, where: 'in', about: 'Impossible to leave.' },
  plant: { name: 'Potted fern', value: 14, w: 1, h: 1, solid: true, where: 'any', about: 'Thrives on compliments.' },
  shelf: { name: 'Bookshelf', value: 28, w: 2, h: 1, solid: true, where: 'in', about: 'Mostly bird books.' },
  fishbowl: { name: 'Fishbowl', value: 30, w: 1, h: 1, solid: true, where: 'in', about: 'Someone small lives here.' },
  stove: { name: 'Iron stove', value: 50, w: 1, h: 1, solid: true, where: 'in', glows: true, about: 'Cook on it, or just stand near it.' },
  perch: { name: 'Bird perch', value: 30, w: 1, h: 1, solid: true, where: 'in', about: 'Your feathered friend will use it.' },
  festive: { name: 'Festive tree', value: 40, w: 1, h: 1, solid: true, where: 'any', glows: true, about: 'Twinkles all year.' },
  fence: { name: 'Picket fence', value: 4, w: 1, h: 1, solid: true, where: 'out', about: 'Neat and white.' },
  lantern: { name: 'Garden lantern', value: 18, w: 1, h: 1, solid: true, where: 'out', glows: true, about: 'Lights the way home.' },
  flowers: { name: 'Flower bed', value: 12, w: 1, h: 1, solid: false, where: 'out', about: 'Winter roses.' },
  snowman: { name: 'Snowman', value: 20, w: 1, h: 1, solid: true, where: 'out', about: 'Never melts. Do not ask.' },
  birdbath: { name: 'Bird bath', value: 24, w: 1, h: 1, solid: true, where: 'out', about: 'Always slightly splashy.' },
};

export const FURNITURE_IDS = Object.keys(FURNITURE) as FurnitureId[];

const FISH_VALUE: Record<Rarity, number> = { Common: 9, Uncommon: 20, Rare: 48, Legendary: 130 };

export function isFood(id: string): id is FoodId {
  return Object.hasOwn(FOODS, id);
}

export function isFurniture(id: string): id is FurnitureId {
  return Object.hasOwn(FURNITURE, id);
}

export function isItem(id: string): id is ItemId {
  return isFish(id) || isFood(id) || isFurniture(id) || Object.hasOwn(MATERIALS, id);
}

export function itemInfo(id: ItemId): Basic {
  if (isFish(id)) return { name: FISH[id].name, value: FISH_VALUE[FISH[id].rarity], about: `${FISH[id].rarity} fish. Some bird will adore it.` };
  if (isFood(id)) return FOODS[id];
  if (isFurniture(id)) return FURNITURE[id];
  return MATERIALS[id];
}

/** Hearts this restores when eaten, or 0 if it is not a snack. */
export function heartsFrom(id: ItemId): number {
  return id === 'berry' ? 1 : isFood(id) ? FOODS[id].hearts : 0;
}

export function countOf(bag: Bag, id: ItemId): number {
  return bag[id] ?? 0;
}

export function hasAll(bag: Bag, needs: Bag): boolean {
  return (Object.entries(needs) as [ItemId, number][]).every(([id, n]) => countOf(bag, id) >= n);
}

export function addTo(bag: Bag, id: ItemId, count: number): void {
  const next = countOf(bag, id) + count;
  if (next > 0) bag[id] = next;
  else delete bag[id];
}

export function takeAll(bag: Bag, needs: Bag): void {
  for (const [id, n] of Object.entries(needs) as [ItemId, number][]) addTo(bag, id, -n);
}
