import type { Bag, ItemId } from './items';

export interface Cost {
  items: Bag;
  coins: number;
}

/** The homes, in order. You start with the tent. */
export interface HomeTier {
  name: string;
  about: string;
  cost: Cost;
  /** Size of the room inside, in tiles, walls included. Null for the tent, which has no inside. */
  room: { w: number; h: number } | null;
}

export const HOME_TIERS: readonly HomeTier[] = [
  { name: 'Patchwork tent', about: 'It keeps most of the weather out.', cost: { items: {}, coins: 0 }, room: null },
  {
    name: 'Little cabin', about: 'Four walls, a door and a proper bed.',
    cost: { items: { wood: 20, stone: 8 }, coins: 0 }, room: { w: 9, h: 8 },
  },
  {
    name: 'Cozy cottage', about: 'A bigger room, a chimney and curtains.',
    cost: { items: { wood: 40, stone: 25, fluff: 8 }, coins: 150 }, room: { w: 12, h: 9 },
  },
  {
    name: 'Lantern farmhouse', about: 'A porch strung with lights. The whole valley can see it.',
    cost: { items: { wood: 70, stone: 50, crystal: 10, ember: 1 }, coins: 400 }, room: { w: 15, h: 11 },
  },
];

export const TOOL_NAMES = ['Hand-me-down tools', 'Sturdy tools', 'Crystal tools'] as const;
/** Damage to trees, rocks and grumps for each tool level. */
export const TOOL_POWER = [2, 3, 6] as const;
export const TOOL_COSTS: readonly Cost[] = [
  { items: {}, coins: 0 },
  { items: { wood: 10, stone: 15 }, coins: 80 },
  { items: { stone: 25, crystal: 8, fluff: 6 }, coins: 250 },
];

export type Station = 'bench' | 'stove';

export interface Recipe {
  id: string;
  makes: ItemId;
  count: number;
  station: Station;
  needs: Bag;
}

const recipe = (station: Station, makes: ItemId, needs: Bag, count = 1): Recipe => ({ id: `${station}-${makes}`, makes, count, station, needs });

export const RECIPES: readonly Recipe[] = [
  recipe('bench', 'table', { wood: 8 }),
  recipe('bench', 'chair', { wood: 4 }),
  recipe('bench', 'shelf', { wood: 10 }),
  recipe('bench', 'stove', { stone: 16, wood: 4 }),
  recipe('bench', 'rug', { fluff: 4 }),
  recipe('bench', 'sofa', { wood: 8, fluff: 6 }),
  recipe('bench', 'lamp', { wood: 3, crystal: 1 }),
  recipe('bench', 'perch', { wood: 6, fluff: 1 }),
  recipe('bench', 'plant', { wood: 2, berry: 3 }),
  recipe('bench', 'fence', { wood: 2 }, 2),
  recipe('bench', 'lantern', { stone: 3, crystal: 1 }),
  recipe('bench', 'flowers', { berry: 2, wood: 1 }),
  recipe('bench', 'birdbath', { stone: 10 }),
  recipe('stove', 'jam', { berry: 5 }),
  recipe('stove', 'stew', { puff: 1, berry: 2 }),
  recipe('stove', 'gingerbread', { ginger: 1, berry: 2 }, 2),
];
