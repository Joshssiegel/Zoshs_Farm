import type { BirdId } from '../logic/birds';
import type { FoeId } from '../logic/quests';
import type { Command } from '../world/commands';
import type { Mailbox } from '../world/mail';
import type { MapId } from '../world/map';
import type { Dir, Foe, LookId, Player, PlayerId, World, WorldEvent } from '../world/state';

/**
 * What a phone and the host of a shared farm say to each other, as JSON.
 *
 * Each phone walks its own player and reports where it is, so walking never waits for the network.
 * The host runs everything else and sends out what changed, ten times a second at most.
 */

/** Raise this when an older phone could no longer follow along. */
export const PROTOCOL = 1;

type Flag = 0 | 1;
type FoeRow = [kind: FoeId, x: number, y: number, mode: Foe['mode'], moving: Flag, hurt: Flag];
type BirdRow = [kind: BirdId, x: number, y: number, facing: -1 | 1, resting: Flag, meeting: Flag];
type PlayerRow = [map: MapId, x: number, y: number, dir: Dir, moving: Flag, riding: Flag, busy: Flag, abed: Player['abed'], seat?: Player['seat']];
/** The parts of a player that others can see but that rarely change. */
type AboutRow = [name: string, look: LookId, companion: BirdId | null, tools: number, birds: BirdId[], names?: Player['birdNames']];

/** Everything all players may know. */
export interface Shared {
  home: World['home'];
  festival: boolean;
  /** Older hosts do not say. */
  lanterns?: World['lanterns'];
  nodes: World['nodes'];
  foes: Record<string, FoeRow>;
  birds: Record<string, BirdRow>;
  about: Record<PlayerId, AboutRow>;
  players: Record<PlayerId, PlayerRow>;
}
const TABLES = ['nodes', 'foes', 'birds', 'about', 'players'] as const;
type Table = (typeof TABLES)[number];

/** What changed. In the tables, null means gone. */
export type Patch = { clock?: number; home?: World['home']; festival?: boolean; lanterns?: World['lanterns'] } & { [T in Table]?: Record<string, Shared[T][string] | null> };

/** A player's own things, which only they are told about. Where they are is not here: their phone knows best. */
const OWN = ['name', 'look', 'hearts', 'coins', 'xp', 'caught', 'bag', 'tools', 'birds', 'meals', 'tastes', 'companion', 'birdNames', 'riding', 'quests', 'shooed', 'chats', 'abed', 'seat'] as const;
export type Own = Pick<Player, (typeof OWN)[number]>;

/** Something said, as the farm remembers it. The name is the one they had then. */
export interface Remark {
  from: PlayerId;
  name: string;
  text: string;
  /** Milliseconds, by the host's clock. No two are the same. */
  at: number;
}

/** Where the host has put you. `jump` counts the times it has, so reports from before one are ignored. */
export interface Spot {
  jump: number;
  map: MapId;
  x: number;
  y: number;
  dir: Dir;
}

export type ToHost =
  | { t: 'hello'; v: number; key: string }
  | { t: 'hello'; v: number; name: string; look: LookId }
  | { t: 'at'; jump: number; x: number; y: number; dir: Dir; moving: boolean }
  | { t: 'do'; command: Command }
  | { t: 'still here' };

export type Goodbye = 'elsewhere' | 'full' | 'unknown' | 'old' | 'broken';

/** `mail` is this player's own, told to nobody else. Hosts from before there was post never send it. */
export type FromHost =
  | { t: 'hi'; me: PlayerId; key: string; farm: string; clock: number; shared: Shared; own: Own; spot: Spot; said?: Remark[]; mail?: Mailbox }
  | { t: 'now'; patch?: Patch; own?: Own; spot?: Spot; events?: WorldEvent[]; mail?: Mailbox }
  | { t: 'bye'; why: Goodbye };

const flag = (on: boolean): Flag => (on ? 1 : 0);

export function ownOf(player: Player): Own {
  return Object.fromEntries(OWN.map((key) => [key, player[key]])) as unknown as Own;
}

export function shareOf(world: World, moving: (id: PlayerId) => boolean): Shared {
  const table = <T, R>(things: readonly T[], id: (thing: T) => string | number, row: (thing: T) => R) => Object.fromEntries(things.map((thing) => [id(thing), row(thing)])) as Record<string, R>;
  const players = Object.values(world.players);
  const whereabouts = (p: Player): PlayerRow => {
    const row: PlayerRow = [p.map, Math.round(p.x), Math.round(p.y), p.dir, flag(moving(p.id)), flag(p.riding), flag(p.busy), p.abed];
    if (p.seat) row.push(p.seat);
    return row;
  };
  return {
    home: world.home,
    festival: world.festival,
    lanterns: world.lanterns,
    nodes: world.nodes,
    foes: table(world.foes, (f) => f.id, (f): FoeRow => [f.kind, Math.round(f.x), Math.round(f.y), f.mode, flag(f.vx !== 0 || f.vy !== 0), flag(f.hurt > 0)]),
    birds: table(world.wild, (b) => b.id, (b): BirdRow => [b.kind, Math.round(b.x), Math.round(b.y), b.facing, flag(b.rest > 0), flag(b.meeting !== null)]),
    about: table(players, (p) => p.id, (p): AboutRow => [p.name, p.look, p.companion, p.tools, Object.keys(p.birds) as BirdId[], p.birdNames]),
    players: table(players, (p) => p.id, whereabouts),
  };
}

/** Every value as text, so a later state can be compared with it even though the world changes in place. */
export type Known = { home: string; festival: string; lanterns: string } & { [T in Table]: Map<string, string> };

export function record(shared: Shared): Known {
  const tables = TABLES.map((t) => [t, new Map(Object.entries(shared[t]).map(([id, row]) => [id, JSON.stringify(row)]))]);
  return { home: JSON.stringify(shared.home), festival: String(shared.festival), lanterns: JSON.stringify(shared.lanterns ?? null), ...Object.fromEntries(tables) } as Known;
}

/** What to tell someone who knows `old` about `next`, or null if nothing changed. `now` is `next` as recorded. */
export function changes(old: Known, next: Shared, now: Known): Patch | null {
  const patch: Patch = {};
  if (old.home !== now.home) patch.home = next.home;
  if (old.festival !== now.festival) patch.festival = next.festival;
  if (old.lanterns !== now.lanterns) patch.lanterns = next.lanterns ?? null;
  for (const t of TABLES) {
    const rows: Record<string, unknown> = {};
    for (const [id, text] of now[t]) if (old[t].get(id) !== text) rows[id] = next[t][id];
    for (const id of old[t].keys()) if (!now[t].has(id)) rows[id] = null;
    if (Object.keys(rows).length > 0) Object.assign(patch, { [t]: rows });
  }
  return Object.keys(patch).length > 0 ? patch : null;
}
