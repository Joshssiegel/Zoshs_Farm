import { isObject, readWorld } from '../state/save';
import { changes, ownOf, PROTOCOL, record, shareOf, type FromHost, type Goodbye, type Known, type Remark, type Spot } from '../session/wire';
import { readCommand, type Command } from '../world/commands';
import { leaveNote, mailboxOf, noPost, readPost, takeNote, type Post } from '../world/mail';
import { speedOf, step, stockUp, type Order } from '../world/sim';
import { fits } from '../world/space';
import { createPlayer, LOOK_IDS, type Dir, type Player, type PlayerId, type World, type WorldEvent } from '../world/state';

/** One phone's end of the line. */
export interface Link {
  send(text: string): void;
  close(): void;
}

/** A farm as it is stored. Its world holds everyone who lives there, here or not. */
export interface FarmRecord {
  version: 1;
  name: string;
  world: World;
  /** Each player's key, which lets their phones in as them. */
  keys: Record<string, PlayerId>;
  /** The last things said, oldest first. */
  said: Remark[];
  /** The time of the last thing said before each player first came. They are not shown that, or anything earlier. */
  since: Record<PlayerId, number>;
  /** Notes waiting in the mailbox. */
  post: Post;
}

/** How many can be in a farm at once, and how many it will ever remember. */
export const MAX_HERE = 8;
export const MAX_MEMBERS = 40;
/** How many remarks a farm remembers. */
export const MAX_SAID = 100;
/** Seconds between updates to the phones, at most. */
const SEND_EVERY = 0.1;
const CLOCK_EVERY = 4;
/** Seconds of silence before a phone is taken to have gone. */
const SILENCE = 35;
/** Messages a second a phone may keep up, and how many it may send in a burst. */
const TALK_RATE = 40;
const TALK_BURST = 160;
/** Seconds of walking that may arrive at once after a hiccup in the network. */
const CATCH_UP = 4;
const DIRS: readonly Dir[] = ['down', 'up', 'left', 'right'];

/** Things that happen to a player that everyone gets to see. The rest is told to that player alone. */
const PUBLIC: readonly WorldEvent['type'][] = [
  'swing', 'tap', 'felled', 'bop', 'cheered', 'hurt', 'fainted', 'built', 'abed', 'slept', 'befriended', 'levelUp', 'questDone', 'emote', 'said', 'hug', 'wish', 'lanternsLit', 'arrived', 'left',
];

interface Guest {
  id: PlayerId;
  link: Link;
  jump: number;
  /** The last jump they have been told of. */
  told: number;
  moving: boolean;
  /** How far they may still go before it looks like teleporting, in pixels. */
  reach: number;
  quiet: number;
  talk: number;
  own: string;
  mail: string;
}

/** Makes a shared farm from someone's own. Returns null if it is not a farm. */
export function foundFarm(raw: unknown, key: string): FarmRecord | null {
  if (!isObject(raw) || !isObject(raw.world) || typeof raw.me !== 'string') return null;
  const world = readWorld(raw.world);
  const me = Object.hasOwn(world.players, raw.me) ? world.players[raw.me]! : null;
  if (!me) return null;
  world.players = { p1: { ...me, id: 'p1' } };
  return { version: 1, name: me.name, world, keys: { [key]: 'p1' }, said: [], since: {}, post: noPost() };
}

export function readFarm(raw: unknown): FarmRecord | null {
  if (!isObject(raw) || raw.version !== 1 || !isObject(raw.world) || !isObject(raw.keys)) return null;
  const world = readWorld(raw.world);
  const keys = Object.fromEntries(Object.entries(raw.keys).filter(([, id]) => typeof id === 'string' && Object.hasOwn(world.players, id))) as FarmRecord['keys'];
  // Farms from before there was a history have neither of these.
  const said = (Array.isArray(raw.said) ? raw.said : []).filter((r): r is Remark => isObject(r) && typeof r.from === 'string' && typeof r.name === 'string' && typeof r.text === 'string' && Number.isFinite(r.at));
  const since = Object.fromEntries(Object.entries(isObject(raw.since) ? raw.since : {}).filter(([, at]) => Number.isFinite(at))) as FarmRecord['since'];
  return { version: 1, name: typeof raw.name === 'string' ? raw.name : 'Zosh', world, keys, said, since, post: readPost(raw.post, world.players) };
}

/**
 * The host of one shared farm. It knows nothing about Cloudflare: something else hands it text from
 * phones and calls `tick`. Only people who are here are in the world, so nobody is chased, or kept
 * from sleeping, while they are away. Time stands still when everyone has gone. `now` is the real time.
 * `keep` stores the farm at once: a note must not be lost after its writer has been told that it was left.
 */
export function createRoom(farm: FarmRecord, newKey: () => string, now: () => number = Date.now, keep: () => void = () => {}) {
  const { world, keys, since, post } = farm;
  let { said } = farm;
  const away = new Map<PlayerId, Player>(Object.entries(world.players));
  world.players = {};
  const guests = new Map<Link, Guest>();
  let known: Known | null = null;
  let events: WorldEvent[] = [];
  let sinceSend = 0;
  let sinceClock = 0;
  let clockSent = world.clock;
  let stocked = false;
  let changed = false;

  const tell = (link: Link, message: FromHost) => link.send(JSON.stringify(message));
  const guestOf = (id: PlayerId) => [...guests.values()].find((g) => g.id === id);
  /** Everyone who lives here, whether or not they are in. */
  const members = (): Record<PlayerId, Player> => ({ ...Object.fromEntries(away), ...world.players });
  const share = () => shareOf(world, (id) => guestOf(id)?.moving ?? false);
  const spotOf = (guest: Guest): Spot => {
    const { map, x, y, dir } = world.players[guest.id]!;
    return { jump: guest.jump, map, x, y, dir };
  };

  /** Runs the rules, and notices when they have moved someone: through a door, home to bed, out from under a new house. */
  const run = (orders: Order[], dt: number) => {
    const before = [...guests.values()].map((guest) => ({ guest, player: world.players[guest.id]!, ...spotOf(guest) }));
    const happened = step(world, orders, dt, true);
    for (const { guest, player, map, x, y } of before) if (player.map !== map || player.x !== x || player.y !== y) guest.jump += 1;
    for (const e of happened) {
      if (e.type === 'said') {
        e.at = Math.max(now(), (said.at(-1)?.at ?? 0) + 1);
        said = [...said, { from: e.player, name: world.players[e.player]!.name, text: e.text, at: e.at }].slice(-MAX_SAID);
      }
      if (e.type === 'hurt') guestOf(e.player)!.reach += 40;
      if (e.type !== 'open' && e.type !== 'swing' && e.type !== 'wish' && e.type !== 'denied') changed = true;
    }
    events.push(...happened);
  };

  /** Tells everyone what is new to them. */
  const flush = () => {
    sinceSend = 0;
    const shared = share();
    const latest = record(shared);
    let patch = known && changes(known, shared, latest);
    known = latest;
    if (sinceClock >= CLOCK_EVERY || Math.abs(world.clock - clockSent) > 30) {
      patch = { ...patch, clock: world.clock };
      sinceClock = 0;
    }
    clockSent = world.clock;
    const news = events;
    events = [];
    const everyone = members();
    for (const guest of [...guests.values()]) {
      const own = ownOf(world.players[guest.id]!);
      const text = JSON.stringify(own);
      const mine = news.filter((e) => e.player === guest.id || PUBLIC.includes(e.type));
      const message: FromHost = { t: 'now' };
      if (patch) message.patch = patch;
      if (text !== guest.own) message.own = own;
      if (guest.jump !== guest.told) message.spot = spotOf(guest);
      if (mine.length > 0) message.events = mine;
      const mail = mailboxOf(post, everyone, guest.id);
      const mailText = JSON.stringify(mail);
      if (mailText !== guest.mail) message.mail = mail;
      guest.mail = mailText;
      guest.own = text;
      guest.told = guest.jump;
      if (Object.keys(message).length > 1) tell(guest.link, message);
    }
  };

  const remove = (link: Link) => {
    const guest = guests.get(link);
    if (!guest) return;
    guests.delete(link);
    const player = world.players[guest.id]!;
    delete world.players[guest.id];
    Object.assign(player, { busy: false, moving: false, abed: null, seat: null, riding: false, swing: 0, safe: 0, steer: { x: 0, y: 0 } });
    away.set(guest.id, player);
    // A bird they were with goes back to pecking about.
    for (const bird of world.wild) if (bird.meeting === guest.id) bird.meeting = null;
    events.push({ player: guest.id, type: 'left', name: player.name });
    changed = true;
  };

  const dismiss = (link: Link, why: Goodbye) => {
    remove(link);
    tell(link, { t: 'bye', why });
    link.close();
  };

  /** Lets a phone in, as someone the farm knows or as someone new. */
  const welcome = (link: Link, hello: Record<string, unknown>) => {
    if (hello.v !== PROTOCOL) return dismiss(link, 'old');
    let key = typeof hello.key === 'string' ? hello.key : null;
    if (key !== null && !Object.hasOwn(keys, key)) return dismiss(link, 'unknown');
    // The newest phone wins, so nobody is locked out by one they left on.
    const other = key !== null ? guestOf(keys[key]!) : undefined;
    if (other) dismiss(other.link, 'elsewhere');
    if (guests.size >= MAX_HERE || (key === null && Object.keys(keys).length >= MAX_MEMBERS)) return dismiss(link, 'full');
    if (key === null) {
      const name = typeof hello.name === 'string' ? hello.name.replace(/\s+/g, ' ').trim().slice(0, 12) : '';
      const numbers = Object.values(keys).map((id) => Number(id.slice(1)));
      const id = `p${Math.max(0, ...numbers) + 1}`;
      away.set(id, createPlayer(id, name || 'Friend', LOOK_IDS.find((l) => l === hello.look) ?? 'berry'));
      key = newKey();
      keys[key] = id;
      since[id] = said.at(-1)?.at ?? 0;
    }
    const id = keys[key]!;
    const player = away.get(id)!;
    away.delete(id);
    // Not on top of whoever is already on the doorstep.
    for (const shift of [0, 14, -14, 28, -28]) {
      const taken = Object.values(world.players).some((p) => p.map === player.map && Math.hypot(p.x - player.x - shift, p.y - player.y) < 10);
      if (taken || !fits(world, player.map, player.x + shift, player.y)) continue;
      player.x += shift;
      break;
    }
    player.safe = 3;
    world.players[id] = player;
    if (!stocked) stockUp(world);
    stocked = true;
    flush();
    const own = ownOf(player);
    const mail = mailboxOf(post, members(), id);
    const guest: Guest = { id, link, jump: 0, told: 0, moving: false, reach: 100, quiet: 0, talk: TALK_BURST, own: JSON.stringify(own), mail: JSON.stringify(mail) };
    guests.set(link, guest);
    tell(link, { t: 'hi', me: id, key, farm: farm.name, clock: world.clock, shared: share(), own, spot: spotOf(guest), said: said.filter((r) => r.at > (since[id] ?? 0)), mail });
    events.push({ player: id, type: 'arrived', name: player.name });
    changed = true;
    flush();
  };

  /** A phone says where its player has walked to. Believed if they could have. */
  const report = (guest: Guest, at: Record<string, unknown>) => {
    const { x, y, dir } = at;
    if (at.jump !== guest.jump || typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x + y)) return;
    const player = world.players[guest.id]!;
    const distance = Math.hypot(x - player.x, y - player.y);
    const stuck = !fits(world, player.map, player.x, player.y);
    if (distance > guest.reach || (!stuck && !fits(world, player.map, x, y))) {
      guest.jump += 1;
      return;
    }
    guest.reach -= distance;
    if (distance > 0) player.abed = player.seat = null;
    player.x = x;
    player.y = y;
    if (DIRS.includes(dir as Dir)) player.dir = dir as Dir;
    guest.moving = at.moving === true;
  };

  const handleMail = (player: Player, command: Extract<Command, { type: 'leaveNote' | 'takeNote' }>) => {
    const waiting = post.notes.length;
    if (command.type === 'leaveNote') events.push(leaveNote(post, members(), player, command));
    else {
      const letter = takeNote(post, player, command.id);
      if (letter?.item) events.push({ player: player.id, type: 'gain', item: letter.item, count: 1 });
    }
    if (post.notes.length !== waiting) {
      changed = true;
      keep();
    }
    flush();
  };

  const obey = (guest: Guest, command: Command) => {
    const player = world.players[guest.id]!;
    // Where they are comes from `at`.
    if (command.type === 'steer') return;
    if (command.type === 'leaveNote' || command.type === 'takeNote') {
      handleMail(player, command);
      return;
    }
    // The network squeezes some taps together, which should not make them miss.
    if (command.type === 'act' && player.swing < 0.15) player.swing = 0;
    run([{ player: guest.id, command }], 0);
    if (events.length > 0) flush();
  };

  return {
    /** The living world, for tests and the curious. Change it through `receive`. */
    world,
    get here() {
      return guests.size;
    },
    /** True once after anything worth storing has happened. */
    takeChanged(): boolean {
      const was = changed;
      changed = false;
      return was;
    },
    store(): FarmRecord {
      return { version: 1, name: farm.name, keys, said, since, post, world: { ...world, players: { ...Object.fromEntries(away), ...world.players }, foes: [], wild: [] } };
    },
    names: () => Object.values(world.players).map((p) => p.name),

    receive(link: Link, text: string): void {
      let message: unknown;
      try {
        message = text.length <= 1000 ? JSON.parse(text) : null;
      } catch {
        message = null;
      }
      const guest = guests.get(link);
      if (!isObject(message)) return dismiss(link, 'broken');
      if (!guest) {
        if (message.t === 'hello') welcome(link, message);
        else dismiss(link, 'broken');
        return;
      }
      guest.quiet = 0;
      guest.talk -= 1;
      if (guest.talk < 0) return dismiss(link, 'broken');
      if (message.t === 'at') report(guest, message);
      else if (message.t === 'do') {
        const command = readCommand(message.command);
        if (command) obey(guest, command);
      }
    },

    leave(link: Link): void {
      remove(link);
    },

    tick(dt: number): void {
      for (const guest of [...guests.values()]) {
        guest.quiet += dt;
        guest.talk = Math.min(TALK_BURST, guest.talk + TALK_RATE * dt);
        // A little faster than they can really go, for clocks that disagree.
        const speed = speedOf(world.players[guest.id]!) * 1.25;
        guest.reach = Math.min(Math.max(speed * CATCH_UP, 60), guest.reach + speed * dt);
        if (guest.quiet > SILENCE) {
          remove(guest.link);
          guest.link.close();
        }
      }
      if (guests.size === 0) return;
      run([], dt);
      sinceSend += dt;
      sinceClock += dt;
      if (sinceSend >= SEND_EVERY - 0.001) flush();
    },
  };
}

export type Room = ReturnType<typeof createRoom>;
