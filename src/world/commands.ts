import { BIRDS, type BirdId } from '../logic/birds';
import { isFish, type FishId } from '../logic/fish';
import { isFurniture, isItem, type FurnitureId, type ItemId } from '../logic/items';
import { QUESTS, type QuestId } from '../logic/quests';
import { NPCS, type NpcId } from '../logic/townsfolk';
import { EMOTES, type Emote, type PlayerId } from './state';

/**
 * Everything a player can ask of the world. Commands are plain JSON and say what the player wants,
 * never what the result is, so they could come over a network from another phone just as well.
 */
export type Command =
  | { type: 'steer'; x: number; y: number }
  | { type: 'act' }
  /** Gets up from a seat. Walking off does too, but a phone that walks its own player has to say so. */
  | { type: 'stand' }
  | { type: 'busy'; on: boolean }
  | { type: 'ride'; on: boolean }
  | { type: 'companion'; bird: BirdId }
  /** An empty name takes the name away. */
  | { type: 'nameBird'; bird: BirdId; name: string }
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
  /** The festival's lanterns, for a farm that held it before there were any. */
  | { type: 'lightLanterns' }
  | { type: 'landFish'; fish: FishId }
  | { type: 'feedBird'; bird: number; fish: FishId; scares: number }
  | { type: 'leaveBird'; bird: number; scared: boolean }
  | { type: 'emote'; emote: Emote }
  | { type: 'say'; text: string }
  | { type: 'hug'; to: PlayerId }
  | { type: 'give'; to: PlayerId; item: ItemId | 'coins'; count: number }
  /** Puts a note for a farm-mate in the mailbox. `id` is made up by the phone, so it can ask again after losing the line. */
  | { type: 'leaveNote'; to: PlayerId; id: string; text: string; item: ItemId | null }
  /** Puts a letter away after reading it. */
  | { type: 'takeNote'; id: string };

type Check = (value: unknown) => boolean;
const text: Check = (v) => typeof v === 'string' && v.length <= 200;
const number: Check = (v) => typeof v === 'number' && Number.isFinite(v);
const whole: Check = (v) => Number.isSafeInteger(v);
const flag: Check = (v) => typeof v === 'boolean';
const oneOf = (values: readonly string[]): Check => (v) => typeof v === 'string' && values.includes(v);
const idFrom = (known: (id: string) => boolean): Check => (v) => typeof v === 'string' && known(v);
const keyOf = (table: object): Check => idFrom((id) => Object.hasOwn(table, id));
const item = idFrom(isItem);
const noteId = idFrom((id) => /^[a-z0-9]{1,40}$/.test(id));

/** What each command must carry. The compiler insists that none is left out. */
const SHAPES: { [T in Command['type']]: Record<Exclude<keyof Extract<Command, { type: T }>, 'type'>, Check> } = {
  steer: { x: number, y: number },
  act: {},
  stand: {},
  busy: { on: flag },
  ride: { on: flag },
  companion: { bird: keyOf(BIRDS) },
  nameBird: { bird: keyOf(BIRDS), name: text },
  eat: { item },
  sleep: { until: oneOf(['morning', 'evening']) },
  build: {},
  craft: { recipe: text },
  upgradeTools: {},
  buy: { npc: keyOf(NPCS), item },
  sell: { item, count: whole },
  place: { item: idFrom(isFurniture), x: whole, y: whole },
  pickUp: { x: whole, y: whole },
  chat: { npc: keyOf(NPCS) },
  acceptQuest: { quest: keyOf(QUESTS) },
  finishQuest: { quest: keyOf(QUESTS) },
  lightLanterns: {},
  landFish: { fish: idFrom(isFish) },
  feedBird: { bird: whole, fish: idFrom(isFish), scares: (v) => whole(v) && (v as number) >= 0 },
  leaveBird: { bird: whole, scared: flag },
  emote: { emote: oneOf(EMOTES) },
  say: { text },
  hug: { to: text },
  give: { to: text, item: (v) => v === 'coins' || item(v), count: whole },
  leaveNote: { to: text, id: noteId, text, item: (v) => v === null || item(v) },
  takeNote: { id: noteId },
};

/** Checks something that came over the network. Returns null unless it is a well-formed command. */
export function readCommand(raw: unknown): Command | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { type } = raw as { type?: unknown };
  if (typeof type !== 'string' || !Object.hasOwn(SHAPES, type)) return null;
  const shape: Record<string, Check> = SHAPES[type as Command['type']];
  const clean: Record<string, unknown> = { type };
  for (const [key, check] of Object.entries(shape)) {
    const value = (raw as Record<string, unknown>)[key];
    if (!check(value)) return null;
    clean[key] = value;
  }
  return clean as Command;
}
