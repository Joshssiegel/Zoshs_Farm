import type { BirdId } from '../logic/birds';
import type { FishId } from '../logic/fish';
import type { FurnitureId, ItemId } from '../logic/items';
import type { QuestId } from '../logic/quests';
import type { NpcId } from '../logic/townsfolk';

/**
 * Everything a player can ask of the world. Commands are plain JSON and say what the player wants,
 * never what the result is, so they could come over a network from another phone just as well.
 */
export type Command =
  | { type: 'steer'; x: number; y: number }
  | { type: 'act' }
  | { type: 'busy'; on: boolean }
  | { type: 'ride'; on: boolean }
  | { type: 'companion'; bird: BirdId }
  | { type: 'eat'; item: ItemId }
  | { type: 'sleep'; until: 'morning' | 'evening' }
  | { type: 'build' }
  | { type: 'craft'; recipe: string }
  | { type: 'upgradeTools' }
  | { type: 'buy'; npc: NpcId; item: ItemId }
  | { type: 'sell'; item: ItemId; count: number }
  | { type: 'place'; item: FurnitureId; x: number; y: number }
  | { type: 'pickUp'; x: number; y: number }
  | { type: 'chat'; npc: NpcId }
  | { type: 'acceptQuest'; quest: QuestId }
  | { type: 'finishQuest'; quest: QuestId }
  | { type: 'landFish'; fish: FishId }
  | { type: 'feedBird'; bird: number; fish: FishId; scares: number }
  | { type: 'leaveBird'; bird: number; scared: boolean };
