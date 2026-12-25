import { MAX_DT } from '../logic/fishing';
import { MINUTES_PER_SECOND } from '../logic/clock';
import { SETTLE_SECONDS, squareUp, steer, SWING_SECONDS } from '../world/act';
import type { Command } from '../world/commands';
import type { Mailbox } from '../world/mail';
import { stepPlayer } from '../world/sim';
import { createPlayer, createWorld, type Player, type WorldEvent } from '../world/state';
import { targetFor } from '../world/targets';
import type { Session } from './session';
import { PROTOCOL, type FromHost, type Goodbye, type Patch, type Remark, type Shared, type Spot, type ToHost } from './wire';

/** The line to the host. `connect` opens one and reports what comes back. */
export interface Line {
  send(text: string): void;
  close(): void;
}
export type Connect = (on: { open(): void; text(text: string): void; closed(): void }) => Line;

/** `lost` keeps trying again by itself. `over` does not. */
export type LineState = 'joining' | 'live' | 'lost' | 'resting' | 'over';

export interface OnlineSession extends Session {
  readonly state: LineState;
  /** What has been said lately, oldest first, even while this phone was away. A new list whenever it changes. */
  readonly said: readonly Remark[];
  /** Hangs up, for when nobody is looking, and calls again. */
  rest(): void;
  wake(): void;
  close(): void;
}

export interface OnlineOptions {
  connect: Connect;
  hello: { key: string } | { name: string; look: Player['look'] };
  /** The first time in, with the key to come back with. */
  joined(info: { key: string; farm: string }): void;
  ended(why: Goodbye): void;
  /** Milliseconds, as from `Date.now`. */
  now?: () => number;
}

/** Seconds that others take to glide to where the host last put them. */
const GLIDE = 0.13;
const REPORT_EVERY = 0.1;
const KEEP_ALIVE = 10;
/** The host sends the time every few seconds, so this much silence means the line is dead. */
const DEAF_MS = 12_000;
const RETRY_MS = [500, 1000, 2000, 4000, 8000];

interface Glide {
  body: { x: number; y: number };
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
}

/**
 * A farm that is run by a host, seen from one phone. The world here is a copy: the host's news is
 * written into it, others glide between the places they are reported at, and this phone's own
 * player is walked right here so that it answers the thumb at once.
 */
export function createOnlineSession(options: OnlineOptions): OnlineSession {
  const clock = options.now ?? (() => Date.now());
  const world = createWorld(1);
  let me = 'p1';
  // Until the host says what is in the mailbox, there is none to look in.
  world.players[me] = { ...createPlayer(me, '', 'pine'), mail: null };
  let key = 'key' in options.hello ? options.hello.key : null;
  let state: LineState = 'joining';
  let line: Line | null = null;
  let jump = 0;
  let heard = clock();
  let retryAt = 0;
  let tries = 0;
  let sinceReport = 0;
  let sinceSent = 0;
  let reported = '';
  let events: WorldEvent[] = [];
  let said: readonly Remark[] = [];
  /** Fish landed, and things said, while the line was down. */
  let waiting: Command[] = [];
  /** A note that the host has not said it has, or will not have. Asked again after losing the line, until it does. */
  let leaving: Extract<Command, { type: 'leaveNote' }> | null = null;
  /** Letters put away that the host may not know of yet. */
  const taken = new Set<string>();
  const glides = new Map<string, Glide>();

  const self = () => world.players[me]!;
  const say = (message: ToHost) => {
    sinceSent = 0;
    line?.send(JSON.stringify(message));
  };

  /** Moves something to where the host says it is: smoothly, unless it is new or came from far off. */
  const send = (id: string, body: { x: number; y: number }, x: number, y: number, fresh: boolean) => {
    if (fresh || Math.hypot(body.x - x, body.y - y) > 90) {
      Object.assign(body, { x, y });
      glides.delete(id);
    } else glides.set(id, { body, fromX: body.x, fromY: body.y, toX: x, toY: y, t: 0 });
  };

  const apply = (patch: Patch) => {
    if (patch.clock !== undefined) world.clock = patch.clock;
    if (patch.home) world.home = patch.home;
    if (patch.festival !== undefined) world.festival = patch.festival;
    if (patch.lanterns !== undefined) world.lanterns = patch.lanterns;
    for (const [id, node] of Object.entries(patch.nodes ?? {})) {
      if (node) world.nodes[id] = node;
      else delete world.nodes[id];
    }
    for (const [id, row] of Object.entries(patch.foes ?? {})) {
      const n = Number(id);
      const old = world.foes.find((f) => f.id === n);
      if (!row) {
        world.foes = world.foes.filter((f) => f !== old);
        glides.delete(`f${id}`);
        continue;
      }
      const [kind, x, y, mode, moving, hurt] = row;
      const foe = old ?? { id: n, kind, x, y, homeX: x, homeY: y, hp: 1, mode, t: 0, vx: 0, vy: 0, hurt: 0, by: [] };
      if (!old) world.foes.push(foe);
      Object.assign(foe, { mode, vx: moving, vy: 0, hurt: hurt ? 0.25 : 0 });
      send(`f${id}`, foe, x, y, !old);
    }
    for (const [id, row] of Object.entries(patch.birds ?? {})) {
      const n = Number(id);
      const old = world.wild.find((b) => b.id === n);
      if (!row) {
        world.wild = world.wild.filter((b) => b !== old);
        glides.delete(`b${id}`);
        continue;
      }
      const [kind, x, y, facing, resting, meeting] = row;
      const bird = old ?? { id: n, kind, x, y, toX: x, toY: y, facing, rest: 0, stay: 0, meeting: null };
      if (!old) world.wild.push(bird);
      Object.assign(bird, { facing, rest: resting ? 2 : 0, meeting: meeting ? 'someone' : null });
      send(`b${id}`, bird, x, y, !old);
    }
    for (const [id, row] of Object.entries(patch.about ?? {})) {
      if (id === me) continue;
      if (!row) {
        delete world.players[id];
        glides.delete(`p${id}`);
        continue;
      }
      const [name, look, companion, tools, birds, names = {}] = row;
      const other = (world.players[id] ??= createPlayer(id, name, look));
      Object.assign(other, { name, look, companion, tools, birds: Object.fromEntries(birds.map((b) => [b, 1])), birdNames: names });
    }
    for (const [id, row] of Object.entries(patch.players ?? {})) {
      const other = world.players[id];
      if (id === me || !row || !other) continue;
      const [map, x, y, dir, moving, riding, busy, abed, seat = null] = row;
      const fresh = other.map !== map;
      Object.assign(other, { map, dir, moving: moving === 1, riding: riding === 1, busy: busy === 1, abed, seat });
      send(`p${id}`, other, x, y, fresh);
    }
  };

  /** Takes in what the host says is in the mailbox, less what has just been put away here. */
  const sortMail = (mail: Mailbox) => {
    for (const id of taken) if (!mail.letters.some((l) => l.id === id)) taken.delete(id);
    self().mail = { ...mail, letters: mail.letters.filter((l) => !taken.has(l.id)) };
  };

  const stand = (spot: Spot) => {
    jump = spot.jump;
    Object.assign(self(), { map: spot.map, x: spot.x, y: spot.y, dir: spot.dir });
    self().push.t = 0;
    reported = '';
  };

  /** What everyone's news does to the copy of the world. */
  const notice = (event: WorldEvent) => {
    const player = world.players[event.player];
    if (!player) return;
    const mine = event.player === me;
    if (!mine && (event.type === 'swing' || event.type === 'tap' || event.type === 'felled')) player.swing = SWING_SECONDS;
    if (event.type === 'hurt') {
      player.safe = 1.2;
      if (mine) player.push = { x: event.x, y: event.y, t: 0.16 };
    } else if (event.type === 'fainted') player.safe = 3;
    else if (event.type === 'bop') {
      // The host goes by this to tell what is being aimed at, so this copy has to know it too.
      const foe = world.foes.find((f) => f.id === event.foe);
      if (foe && !foe.by.includes(player.id)) foe.by.push(player.id);
    }
  };

  const start = (full: Shared) => {
    // Everything afresh, in case this is a return after some time away.
    glides.clear();
    Object.assign(world, { lanterns: null, nodes: {}, foes: [], wild: [], players: { [me]: self() } });
    // A host from before the lanterns cannot light any, so Maple should not offer: theirs were long ago.
    if (full.lanterns === undefined) world.lanterns = { from: 0, until: 0 };
    apply(full);
  };

  const hear = (text: string) => {
    heard = clock();
    const message = JSON.parse(text) as FromHost;
    if (message.t === 'bye') {
      state = 'over';
      options.ended(message.why);
      return;
    }
    if (message.t === 'hi') {
      const { busy, steer: steering } = self();
      const player = self();
      delete world.players[me];
      me = message.me;
      world.players[me] = player;
      Object.assign(player, { id: me }, message.own);
      world.clock = message.clock;
      start(message.shared);
      stand(message.spot);
      said = message.said ?? [];
      const first = key !== message.key || state === 'joining';
      key = message.key;
      state = 'live';
      tries = 0;
      Object.assign(player, { busy, steer: steering });
      if (busy) say({ t: 'do', command: { type: 'busy', on: true } });
      for (const command of waiting) say({ t: 'do', command });
      waiting = [];
      player.mail = null;
      if (message.mail) sortMail(message.mail);
      for (const id of taken) say({ t: 'do', command: { type: 'takeNote', id } });
      if (leaving && message.mail) say({ t: 'do', command: leaving });
      else if (leaving) {
        // An older host would never answer.
        events.push({ player: me, type: 'noteRefused', id: leaving.id, reason: 'The mailbox cannot take notes just now.' });
        leaving = null;
      }
      if (first) options.joined({ key, farm: message.farm });
      return;
    }
    if (message.patch) apply(message.patch);
    const { seat } = self();
    if (message.own) Object.assign(self(), message.own);
    if (message.mail) sortMail(message.mail);
    if (!seat && self().seat) self().settle = SETTLE_SECONDS;
    if (message.spot) stand(message.spot);
    for (const event of message.events ?? []) {
      notice(event);
      if ((event.type === 'noteLeft' || event.type === 'noteRefused') && event.id === leaving?.id) leaving = null;
      if (event.type === 'said' && event.at !== undefined) said = [...said, { from: event.player, name: world.players[event.player]?.name ?? 'Someone', text: event.text, at: event.at }].slice(-100);
      events.push(event);
    }
  };

  const hangUp = (next: LineState) => {
    const old = line;
    line = null;
    old?.close();
    state = next;
  };

  const call = () => {
    heard = clock();
    let current = true;
    const mine = options.connect({
      open: () => {
        if (current && line === mine) say(key !== null ? { t: 'hello', v: PROTOCOL, key } : { t: 'hello', v: PROTOCOL, ...(options.hello as { name: string; look: Player['look'] }) });
      },
      text: (text) => {
        if (current && line === mine) hear(text);
      },
      closed: () => {
        if (!current || line !== mine) return;
        current = false;
        line = null;
        if (state === 'over' || state === 'resting') return;
        if (state === 'live') state = 'lost';
        retryAt = clock() + RETRY_MS[Math.min(tries++, RETRY_MS.length - 1)]!;
      },
    });
    line = mine;
  };

  /** Says where I am, if that is news. */
  const report = () => {
    if (state !== 'live') return;
    const { x, y, dir, moving } = self();
    const now = `${x},${y},${dir},${moving}`;
    if (now === reported) return;
    reported = now;
    sinceReport = 0;
    say({ t: 'at', jump, x, y, dir, moving });
  };

  call();

  return {
    get me() {
      return me;
    },
    get state() {
      return state;
    },
    get said() {
      return said;
    },
    world,
    send(command) {
      const player = self();
      if (command.type === 'steer') {
        steer(player, command.x, command.y);
        return;
      }
      if (command.type === 'busy') player.busy = command.on;
      if (command.type === 'leaveNote') {
        if (leaving) return;
        leaving = command;
      } else if (command.type === 'takeNote') {
        taken.add(command.id);
        if (player.mail) player.mail = { ...player.mail, letters: player.mail.letters.filter((l) => l.id !== command.id) };
      }
      if (state !== 'live') {
        if (command.type === 'landFish' || command.type === 'say') waiting.push(command);
        return;
      }
      if (command.type === 'act') {
        if (player.swing > 0 || player.settle > 0 || player.busy) return;
        const target = targetFor(world, player);
        // From the first tap, as the seat itself takes a moment to come back from the host.
        if (target?.type === 'seat') player.settle = SETTLE_SECONDS;
        // Swing at once; the host says what came of it.
        if (squareUp(world, player, target)) Object.assign(player, { swing: SWING_SECONDS, seat: null });
      }
      report();
      say({ t: 'do', command });
    },
    tick(dt) {
      if (state === 'live' || state === 'lost') {
        const seconds = Math.min(dt, MAX_DT);
        if (state === 'live') {
          world.clock += seconds * MINUTES_PER_SECOND;
          const { seat } = self();
          stepPlayer(world, self(), seconds);
          // Walking against a wall gets you up without getting you anywhere, so `at` would not show it.
          if (seat && !self().seat) say({ t: 'do', command: { type: 'stand' } });
        } else self().moving = false;
        for (const player of Object.values(world.players)) {
          if (player.id === me) continue;
          player.swing = Math.max(0, player.swing - seconds);
          player.safe = Math.max(0, player.safe - seconds);
        }
        for (const foe of world.foes) foe.hurt = Math.max(0, foe.hurt - seconds);
        for (const [id, g] of glides) {
          g.t += dt;
          const k = Math.min(1, g.t / GLIDE);
          g.body.x = g.fromX + (g.toX - g.fromX) * k;
          g.body.y = g.fromY + (g.toY - g.fromY) * k;
          if (k === 1) glides.delete(id);
        }
        sinceReport += dt;
        sinceSent += dt;
        if (sinceReport >= REPORT_EVERY) report();
        if (state === 'live' && sinceSent > KEEP_ALIVE) say({ t: 'still here' });
      }
      const now = clock();
      if (line && state !== 'over' && now - heard > DEAF_MS) {
        hangUp(state === 'live' ? 'lost' : state);
        retryAt = now;
      }
      if (!line && (state === 'lost' || state === 'joining') && now >= retryAt) call();
      const news = events;
      events = [];
      return news;
    },
    rest() {
      if (state === 'live' || state === 'lost') hangUp('resting');
    },
    wake() {
      if (state !== 'resting') return;
      state = 'lost';
      retryAt = 0;
      tries = 0;
    },
    close: () => hangUp('over'),
  };
}
