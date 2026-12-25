import { BIRDS, type BirdId } from '../logic/birds';
import type { FishId } from '../logic/fish';
import type { Bag, FurnitureId, ItemId } from '../logic/items';
import { levelFor } from '../logic/progress';
import type { Festival } from '../logic/lanterns';
import type { FoeId, QuestId, QuestLog } from '../logic/quests';
import type { NpcId } from '../logic/townsfolk';
import type { Mailbox } from './mail';
import { HOUSE_DOOR, TILE, type MapId } from './map';

/**
 * The whole living world as plain JSON. Whoever runs the simulation owns it and is the only one to
 * change it, through `sim.ts`. Everything else, the screen included, only reads it. Any number of
 * players can be in it.
 */

export type PlayerId = string;
export type Dir = 'down' | 'up' | 'left' | 'right';
/** The farmers to choose from. The first two are the anglers on the dock. */
export const LOOK_IDS = ['pine', 'berry', 'plum', 'honey', 'moss', 'sky'] as const;
export type LookId = (typeof LOOK_IDS)[number];
export type Emote = 'wave' | 'heart' | 'laugh' | 'music';
export const EMOTES: readonly Emote[] = ['wave', 'heart', 'laugh', 'music'];

export interface Player {
  id: PlayerId;
  name: string;
  look: LookId;
  map: MapId;
  /** Feet, in pixels. */
  x: number;
  y: number;
  dir: Dir;
  /** Where the player is steering, each from -1 to 1. */
  steer: { x: number; y: number };
  moving: boolean;
  /** In a menu or a mini-game: stands still, and grumps leave them be. */
  busy: boolean;
  /** Tucked in and waiting for everyone else, until then. */
  abed: 'morning' | 'evening' | null;
  /** The seat they are on, by its left tile, and which place of it. See `seats.ts`. */
  seat: { x: number; y: number; place: number } | null;
  hearts: number;
  coins: number;
  xp: number;
  caught: Partial<Record<FishId, number>>;
  bag: Bag;
  /** Tool level, from 0. */
  tools: number;
  /** Birds befriended, and how many of each. */
  birds: Partial<Record<BirdId, number>>;
  /** Fish each kind of bird has eaten without staying. Reset when one does. */
  meals: Partial<Record<BirdId, number>>;
  /** Fish whose welcome is known, for each kind of bird. */
  tastes: Partial<Record<BirdId, FishId[]>>;
  companion: BirdId | null;
  /** What the player calls their birds, where they have given a name. */
  birdNames: Partial<Record<BirdId, string>>;
  riding: boolean;
  quests: QuestLog;
  shooed: Partial<Record<FoeId, number>>;
  /** Visits to each neighbour, which picks their next line. */
  chats: Partial<Record<NpcId, number>>;
  /** Maple's letter has been read. */
  welcomed?: true;
  /**
   * What the host of a shared farm says is in the mailbox, or null if it is too old to keep post.
   * Only on this phone's own player there, and never stored with them.
   */
  mail?: Mailbox | null;
  /** Seconds left of a swing, of settling on a seat, of being safe after a knock, and of a knockback. */
  swing: number;
  settle: number;
  safe: number;
  push: { x: number; y: number; t: number };
  /** When they last let a wish lantern go. Not kept. */
  wished?: number;
}

export interface Foe {
  id: number;
  kind: FoeId;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  mode: 'wander' | 'chase' | 'windup' | 'lunge' | 'rest';
  /** Seconds left in this mode. */
  t: number;
  vx: number;
  vy: number;
  hurt: number;
  /** Everyone who has bopped it. They all share in the thanks. */
  by: PlayerId[];
}

export interface WildBird {
  id: number;
  kind: BirdId;
  x: number;
  y: number;
  /** Where it is hopping to. */
  toX: number;
  toY: number;
  facing: -1 | 1;
  /** Seconds until it hops again. */
  rest: number;
  /** Seconds until it flies off by itself. */
  stay: number;
  /** The player it is meeting. */
  meeting: PlayerId | null;
}

export interface Placed {
  item: FurnitureId;
  map: MapId;
  x: number;
  y: number;
}

export interface World {
  /** Game minutes; see `logic/clock.ts`. */
  clock: number;
  seed: number;
  nextId: number;
  players: Record<PlayerId, Player>;
  /** The house and yard belong to the farm, so everyone who lives there shares them. */
  home: { tier: number; placed: Placed[] };
  /** Only nodes that have been touched: hits taken so far, or when a cleared one grows back. */
  nodes: Record<string, { hits: number; back: number }>;
  foes: Foe[];
  wild: WildBird[];
  /** When the Big Grump may sulk again. */
  grumpBack: number;
  /** The Lantern Festival has been held, so the town is lit up for good. */
  festival: boolean;
  /** The latest festival to be held, whether or not it is still going. Null if that was before there were lanterns. */
  lanterns: Festival | null;
}

export type WorldEvent = { player: PlayerId } & (
  | { type: 'gain'; item: ItemId; count: number }
  | { type: 'coins'; amount: number }
  | { type: 'swing' }
  | { type: 'tap'; node: string }
  | { type: 'felled'; node: string }
  | { type: 'bop'; foe: number; x: number; y: number }
  | { type: 'cheered'; kind: FoeId; x: number; y: number }
  /** `x` and `y` are the knock, in pixels per second. */
  | { type: 'hurt'; x: number; y: number }
  | { type: 'fainted' }
  | { type: 'healed'; hearts: number }
  | { type: 'levelUp'; level: number }
  | { type: 'open'; target: Target }
  | { type: 'moved'; map: MapId }
  | { type: 'built'; tier: number }
  | { type: 'crafted'; item: ItemId }
  | { type: 'toolsUp'; level: number }
  | { type: 'placed' }
  | { type: 'riding'; on: boolean }
  | { type: 'questStarted'; quest: QuestId }
  | { type: 'questDone'; quest: QuestId }
  | { type: 'abed'; until: 'morning' | 'evening' }
  | { type: 'slept' }
  | { type: 'emote'; emote: Emote }
  /** The host of a shared farm adds when, in its own milliseconds. No two remarks share one. */
  | { type: 'said'; text: string; at?: number }
  | { type: 'hug'; with: PlayerId }
  /** The Lantern Festival begins, or goes on for longer. */
  | { type: 'lanternsLit' }
  /** A wish lantern let go: from where, and when by the world's clock. */
  | { type: 'wish'; x: number; y: number; at: number }
  | { type: 'gave'; to: PlayerId; item: ItemId | 'coins'; count: number }
  | { type: 'gift'; from: PlayerId; item: ItemId | 'coins'; count: number }
  /** The note `id` is in the mailbox, or was not taken and nothing has left the bag. Only in a shared farm, like these: */
  | { type: 'noteLeft'; id: string; name: string }
  | { type: 'noteRefused'; id: string; reason: string }
  | { type: 'arrived'; name: string }
  | { type: 'left'; name: string }
  | { type: 'landed'; fish: FishId; count: number }
  | { type: 'befriended'; bird: BirdId; first: boolean }
  | { type: 'birdLeft'; bird: BirdId }
  | { type: 'changed' }
  | { type: 'denied'; reason: string }
);

/** What the action button would do. */
export type Target =
  | { type: 'foe'; id: number }
  | { type: 'player'; id: PlayerId }
  /** Someone's own bird, at home in the yard. Only screens know where those are, so the rules never pick this. */
  | { type: 'friend'; owner: PlayerId; kind: BirdId }
  | { type: 'npc'; id: NpcId }
  | { type: 'bird'; id: number; kind: BirdId }
  | { type: 'node'; id: string }
  | { type: 'water' }
  | { type: 'enter' }
  | { type: 'leave' }
  | { type: 'bed' }
  | { type: 'bench' }
  | { type: 'mailbox' }
  /** Somewhere to sit, by its left tile. */
  | { type: 'seat'; x: number; y: number }
  /** Getting up again. */
  | { type: 'stand' }
  | { type: 'stove' }
  /** The big tree, on a night for wish lanterns. */
  | { type: 'wish' }
  | { type: 'sign'; text: string };

export function maxHearts(player: Player): number {
  return Math.min(10, 5 + Math.floor((levelFor(player.xp) - 1) / 4));
}

export const center = (tile: number) => tile * TILE + TILE / 2;

/** In front of the house, or the tent. */
export const DOORSTEP = { x: center(HOUSE_DOOR.x), y: center(HOUSE_DOOR.y) + 4 };

export function createPlayer(id: PlayerId, name: string, look: LookId): Player {
  return {
    id, name, look, map: 'valley', ...DOORSTEP, dir: 'down', steer: { x: 0, y: 0 }, moving: false, busy: false, abed: null, seat: null,
    hearts: 5, coins: 20, xp: 0, caught: {}, bag: {}, tools: 0, birds: {}, meals: {}, tastes: {}, companion: null, birdNames: {},
    riding: false, quests: {}, shooed: {}, chats: {}, swing: 0, settle: 0, safe: 0, push: { x: 0, y: 0, t: 0 },
  };
}

export function createWorld(seed: number): World {
  return {
    clock: 8 * 60, seed: seed >>> 0, nextId: 1, players: {}, home: { tier: 0, placed: [] }, nodes: {}, foes: [], wild: [],
    grumpBack: 0, festival: false, lanterns: null,
  };
}

/** What the fishing buddy by the pond wears: something nobody here is wearing. */
export function buddyLook(world: World): LookId {
  const worn = Object.values(world.players).map((p) => p.look);
  return (['berry', 'pine', ...LOOK_IDS] as const).find((look) => !worn.includes(look)) ?? 'berry';
}

/** Tidies something typed into one line of at most `most` characters. May come out empty. */
export function cleanLine(text: string, most: number): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, most);
}

export const MAX_NAME = 12;

/** Tidies something typed into a name. May come out empty. */
export function cleanName(text: string): string {
  return cleanLine(text, MAX_NAME).trim();
}

export function birdName(player: Player, bird: BirdId): string {
  return player.birdNames[bird] ?? BIRDS[bird].name;
}
