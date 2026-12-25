import { BIRDS } from '../logic/birds';
import { HOME_TIERS, TOOL_POWER } from '../logic/crafting';
import { isFish, type FishId } from '../logic/fish';
import { isFurniture, isItem } from '../logic/items';
import type { Angler } from '../logic/progress';
import { FOE_NAMES, QUESTS } from '../logic/quests';
import { NPCS } from '../logic/townsfolk';
import { TILE } from '../world/map';
import { mapOf } from '../world/space';
import { cleanName, createPlayer, createWorld, DOORSTEP, LOOK_IDS, maxHearts, type Placed, type Player, type PlayerId, type World } from '../world/state';

export interface Settings {
  muted: boolean;
  music: boolean;
}

export interface SaveData {
  version: 2;
  settings: Settings;
  world: World;
  /** The player on this device, once they have been created. */
  me: PlayerId | null;
  /** Progress from the fishing-only game, waiting for that player. */
  past: Angler | null;
}

/** The part of `localStorage` the save needs. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SAVE_KEY = 'zoshsFarm.save';
/** The last fishing-only save, and the last save that could not be read, kept in case they are wanted. */
export const OLD_SAVE_KEY = 'zoshsFarm.save.v1';
export const BAD_SAVE_KEY = 'zoshsFarm.save.unreadable';

export function defaultSave(seed = 1): SaveData {
  return { version: 2, settings: { muted: false, music: true }, world: createWorld(seed), me: null, past: null };
}

type Obj = Record<string, unknown>;

export function isObject(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0;
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** The entries of a tally that make sense. Things the game no longer knows are dropped. */
function tally<K extends string>(value: unknown, known: (key: string) => boolean): Partial<Record<K, number>> {
  if (!isObject(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([k, n]) => known(k) && isCount(n) && n > 0)) as Partial<Record<K, number>>;
}

const within = (table: object) => (key: string) => Object.hasOwn(table, key);

function readPlayer(id: PlayerId, raw: Obj): Player {
  const fresh = createPlayer(id, typeof raw.name === 'string' ? raw.name.slice(0, 16) : 'Zosh', LOOK_IDS.find((l) => l === raw.look) ?? 'pine');
  const birds = tally<keyof typeof BIRDS>(raw.birds, within(BIRDS));
  const companion = typeof raw.companion === 'string' && birds[raw.companion as keyof typeof BIRDS] ? (raw.companion as keyof typeof BIRDS) : null;
  const placed = raw.map === 'valley' && isNumber(raw.x) && isNumber(raw.y) ? { x: raw.x, y: raw.y } : DOORSTEP;
  const tastes = isObject(raw.tastes)
    ? Object.fromEntries(
        Object.entries(raw.tastes)
          .filter(([k, v]) => within(BIRDS)(k) && Array.isArray(v))
          .map(([k, v]) => [k, (v as unknown[]).filter((f): f is FishId => typeof f === 'string' && isFish(f))]),
      )
    : {};
  const birdNames = isObject(raw.birdNames)
    ? Object.fromEntries(Object.entries(raw.birdNames).flatMap(([k, v]) => (within(birds)(k) && typeof v === 'string' && cleanName(v) ? [[k, cleanName(v)]] : [])))
    : {};
  const quests = isObject(raw.quests)
    ? Object.fromEntries(Object.entries(raw.quests).filter(([k, v]) => within(QUESTS)(k) && (v === 'active' || v === 'done')))
    : {};
  const player: Player = {
    ...fresh,
    ...placed,
    coins: isCount(raw.coins) ? raw.coins : fresh.coins,
    xp: isCount(raw.xp) ? raw.xp : 0,
    caught: tally(raw.caught, isFish),
    bag: tally(raw.bag, isItem),
    tools: isCount(raw.tools) && raw.tools < TOOL_POWER.length ? raw.tools : 0,
    birds,
    meals: tally(raw.meals, within(BIRDS)),
    tastes,
    companion,
    birdNames,
    quests,
    shooed: tally(raw.shooed, within(FOE_NAMES)),
    chats: tally(raw.chats, within(NPCS)),
    ...(raw.welcomed === true && { welcomed: true }),
  };
  player.hearts = isCount(raw.hearts) ? Math.min(maxHearts(player), Math.max(1, raw.hearts)) : maxHearts(player);
  return player;
}

/** The lasting parts of a stored world. Grumps and wild birds are not kept: new ones turn up. */
export function readWorld(raw: Obj): World {
  const world = createWorld(isNumber(raw.seed) ? raw.seed : 1);
  if (isNumber(raw.clock) && raw.clock >= 0) world.clock = raw.clock;
  if (isNumber(raw.grumpBack)) world.grumpBack = raw.grumpBack;
  world.festival = raw.festival === true;
  if (isObject(raw.lanterns) && isNumber(raw.lanterns.from) && isNumber(raw.lanterns.until)) world.lanterns = { from: raw.lanterns.from, until: raw.lanterns.until };
  if (isObject(raw.home)) {
    const { tier, placed } = raw.home;
    if (isCount(tier) && tier < HOME_TIERS.length) world.home.tier = tier;
    if (Array.isArray(placed)) {
      world.home.placed = placed.filter(
        (p): p is Placed =>
          isObject(p) && typeof p.item === 'string' && isFurniture(p.item) && (p.map === 'valley' || p.map === 'house') && isCount(p.x) && isCount(p.y),
      );
    }
  }
  if (isObject(raw.nodes)) {
    for (const [id, n] of Object.entries(raw.nodes)) if (isObject(n) && isCount(n.hits) && isNumber(n.back)) world.nodes[id] = { hits: n.hits, back: n.back };
  }
  if (isObject(raw.players)) {
    for (const [id, p] of Object.entries(raw.players)) if (isObject(p)) world.players[id] = readPlayer(id, p);
    // The valley changes a little between versions. Nobody should wake up stuck inside a bench.
    const { solid, w } = mapOf(world, 'valley');
    for (const p of Object.values(world.players)) if (solid[Math.floor((p.y - 0.01) / TILE) * w + Math.floor(p.x / TILE)]) Object.assign(p, DOORSTEP);
  }
  return world;
}

/** A save from the fishing-only game. Its night switch is gone, now that the valley has real nights. */
function fromVersion1(data: Obj): SaveData | null {
  if (!isCount(data.xp) || !isObject(data.caught) || !isObject(data.settings)) return null;
  const save = defaultSave();
  save.settings.muted = data.settings.muted === true;
  save.past = { xp: data.xp, caught: tally(data.caught, isFish) };
  return save;
}

/** Turns stored text back into a save, or null if it cannot be one. */
export function parseSave(raw: string): SaveData | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(data)) return null;
  if (data.version === 1) return fromVersion1(data);
  if (data.version !== 2 || !isObject(data.world)) return null;
  const settings = isObject(data.settings) ? data.settings : {};
  const world = readWorld(data.world);
  const past = isObject(data.past) && isCount(data.past.xp) ? { xp: data.past.xp, caught: tally<FishId>(data.past.caught, isFish) } : null;
  return {
    version: 2,
    settings: { muted: settings.muted === true, music: settings.music !== false },
    world,
    me: typeof data.me === 'string' && world.players[data.me] ? data.me : null,
    past,
  };
}

/** Adds this device's player to the world, with anything they caught in the fishing-only game. */
export function addPlayer(save: SaveData, name: string, look: Player['look']): Player {
  const player = createPlayer('p1', name, look);
  if (save.past) {
    player.xp = save.past.xp;
    player.caught = { ...save.past.caught };
    player.bag = { ...save.past.caught };
    player.hearts = maxHearts(player);
    save.past = null;
  }
  save.world.players[player.id] = player;
  save.me = player.id;
  return player;
}
