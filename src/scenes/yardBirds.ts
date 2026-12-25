import { BIRDS, type BirdId } from '../logic/birds';
import { FURNITURE } from '../logic/items';
import { minuteOfDay } from '../logic/clock';
import { houseFootprint, inRect, nodeAt, TILE, YARD } from '../world/map';
import { fits, mapOf, nodeGrown, placedRect } from '../world/space';
import { center, type Player, type PlayerId, type World } from '../world/state';

/**
 * The birds at home in the yard. Only for show: each screen moves them about in its own way.
 * By day they potter. At dusk they waddle to the house and sleep there in a heap, all but the
 * birds of the night, and at dawn they get up again.
 */

export interface Spot {
  x: number;
  y: number;
}

export interface YardBird extends Spot {
  owner: PlayerId;
  kind: BirdId;
  /** Where it is going, by way of what is in between. */
  path: Spot[];
  /** Seconds until it wanders on. */
  rest: number;
  going: boolean;
  /** Keeps it out of step with the rest. */
  phase: number;
  /** Its place among the sleepers, from the first one's bedtime until it is up and out again. */
  place: number | null;
  /** 0 is up and about, `DOZED` fast asleep. In between it is settling down, or getting up. */
  doze: number;
  /** With reduced motion it fades from the yard to its bed: 1 at the start, 0 when done. */
  fade: number;
}

const YARD_BIRDS = 14;
const SPEED = 30;
/** Seconds from lying down to being asleep, and when, in that, its legs are tucked in. */
export const DOZED = 2.6;
export const TUCKED = 0.5;
const FADE_SECONDS = 1.4;

/** They go to bed and get up one after another, in game minutes. People get up at 6 and should not miss it. */
const BEDTIME = 19 * 60 + 20;
const RISING = 6 * 60 + 15;
const APART = 6;

export const upAtNight = (kind: BirdId) => BIRDS[kind].active === 'night';

export function bedtime(clock: number, place: number): boolean {
  const m = minuteOfDay(clock) - place * APART;
  return m >= BEDTIME || m < RISING;
}

/** Small ones lie down first, in front, and tall ones behind them. A peacock's train needs the end. */
const BED_ORDER: readonly BirdId[] = ['chick', 'robin', 'duck', 'heron', 'flamingo', 'goose', 'peacock', 'owl', 'swan'];

/** How far apart sleepers are, side by side and row by row. Close enough to share a wing. */
const SNUG = 16;
const ROW = 11;
/** Half a sleeper, from its middle. */
const HALF = 9;

/** Where `count` birds sleep, best places first, and where the house is from there. */
export interface Roost {
  spots: Spot[];
  wall: 'left' | 'right';
}

/** Room for a bird to lie down: nothing under it, and nothing tall of the players' right in front. */
function restful(world: World, x: number, y: number): boolean {
  if (!fits(world, 'valley', x - HALF + 5, y) || !fits(world, 'valley', x + HALF - 5, y)) return false;
  const row = Math.floor((y - 1) / TILE);
  const [left, right] = [Math.floor((x - HALF) / TILE), Math.floor((x + HALF - 1) / TILE)];
  return !world.home.placed.some((p) => {
    if (p.map !== 'valley') return false;
    const r = placedRect(p);
    const low = p.item === 'fence' || p.item === 'flowers';
    return r.x <= right && r.x + r.w > left && r.y <= row + (low ? 0 : 1) && r.y + r.h > row;
  });
}

/** Up against the west wall if there is room, or else the east one, or else further down the yard. */
export function roostFor(world: World, count: number): Roost {
  const house = houseFootprint(world.home.tier);
  const west = YARD.x * TILE + 2;
  const east = (YARD.x + YARD.w) * TILE - 2;
  const base = (house.y + house.h) * TILE;
  const [wallWest, wallEast] = [house.x * TILE - 13, (house.x + house.w) * TILE + 13];
  const heap = (x0: number, y0: number, step: 1 | -1): Roost => {
    const spots: Spot[] = [];
    for (let row = 0; row < 3; row++) {
      for (let x = x0 + (row % 2) * (SNUG / 2) * step; x > west && x < east;) {
        const ok = restful(world, x, y0 - row * ROW);
        if (ok) spots.push({ x, y: y0 - row * ROW });
        x += step * (ok ? SNUG : 2);
      }
    }
    return { spots, wall: step < 0 ? 'right' : 'left' };
  };
  // On the east side they lie further back, clear of the mailbox.
  let best = heap(wallWest, base - 9, -1);
  const others = [[wallEast, base - 23, 1], ...[4, 5, 6, 7, 8].map((down) => [wallWest, base + down * TILE - 4, -1] as const)] as const;
  for (const [x, y, step] of others) {
    if (best.spots.length >= count) break;
    const next = heap(x, y, step);
    if (next.spots.length > best.spots.length) best = next;
  }
  return best;
}

/** A way round the house and the furniture. Birds hop over fences, and go straight if there is no other way. */
export function wayTo(world: World, from: Spot, to: Spot): Spot[] {
  const map = mapOf(world, 'valley');
  const area = { x: YARD.x - 3, y: YARD.y - 3, w: YARD.w + 6, h: YARD.h + 6 };
  const house = houseFootprint(world.home.tier);
  const shut = new Set<number>();
  const at = (x: number, y: number) => y * map.w + x;
  for (const p of world.home.placed) {
    if (p.map !== 'valley' || !FURNITURE[p.item].solid || p.item === 'fence') continue;
    const r = placedRect(p);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) shut.add(at(x, y));
  }
  const open = (x: number, y: number) => {
    const node = nodeAt(map, x, y);
    return inRect(area, x, y) && !map.solid[at(x, y)] && !inRect(house, x, y) && !(node && nodeGrown(world, node.id)) && !shut.has(at(x, y));
  };
  const clear = (a: Spot, b: Spot) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4);
    for (let i = 0; i <= steps; i++) {
      const x = a.x + ((b.x - a.x) * i) / Math.max(1, steps);
      const y = a.y + ((b.y - a.y) * i) / Math.max(1, steps);
      for (const dx of [-6, 6]) for (const dy of [-5, 0]) if (!open(Math.floor((x + dx) / TILE), Math.floor((y + dy - 0.01) / TILE))) return false;
    }
    return true;
  };
  if (clear(from, to)) return [to];
  const tile = (s: Spot) => ({ x: Math.floor(s.x / TILE), y: Math.floor((s.y - 1) / TILE) });
  const [start, end] = [tile(from), tile(to)];
  if (!inRect(area, start.x, start.y) || !open(end.x, end.y)) return [to];
  // Outwards from the bed, so that following it back from the bird needs no turning round.
  const next = new Map<number, Spot | null>([[at(end.x, end.y), null]]);
  const queue = [end];
  for (let i = 0; i < queue.length && !next.has(at(start.x, start.y)); i++) {
    const here = queue[i]!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [x, y] = [here.x + dx, here.y + dy];
      if (next.has(at(x, y)) || (!open(x, y) && !(x === start.x && y === start.y))) continue;
      next.set(at(x, y), here);
      queue.push({ x, y });
    }
  }
  if (!next.has(at(start.x, start.y))) return [to];
  const stops: Spot[] = [];
  for (let t = next.get(at(start.x, start.y)) ?? null; t; t = next.get(at(t.x, t.y)) ?? null) stops.push({ x: center(t.x), y: center(t.y) + 3 });
  stops.push(to);
  // Cut the corners there is room to cut.
  const way: Spot[] = [];
  for (let here = from; stops.length;) {
    let far = stops.length - 1;
    while (far > 0 && !clear(here, stops[far]!)) far--;
    here = stops[far]!;
    way.push(here);
    stops.splice(0, far + 1);
  }
  return way;
}

export function createYardBirds() {
  const birds = new Map<string, YardBird>();
  let roost: Roost = { spots: [], wall: 'right' };
  let laidOut = '';
  let clock = 0;

  const somewhere = (world: World): Spot => {
    for (let i = 0; i < 12; i++) {
      const x = (YARD.x + 1.5 + Math.random() * (YARD.w - 3)) * TILE;
      const y = (YARD.y + 9.5 + Math.random() * 5) * TILE;
      if (fits(world, 'valley', x, y)) return { x, y };
    }
    return { x: center(YARD.x + 8), y: center(YARD.y + 11) };
  };

  /** Gives everyone who is home a place to sleep. Those who have one keep it, unless the yard has changed. */
  const makeBeds = (world: World, sleepers: readonly YardBird[]) => {
    const furniture = world.home.placed.filter((p) => p.map === 'valley').map((p) => `${p.item}${p.x},${p.y}`);
    const now = `${world.home.tier} ${furniture.join(' ')}`;
    const taken = new Set(sleepers.map((b) => b.place));
    const crowded = sleepers.some((b) => b.place === null) && sleepers.length > roost.spots.length;
    if (now !== laidOut || crowded) {
      laidOut = now;
      roost = roostFor(world, sleepers.length);
    }
    const rank = (b: YardBird) => BED_ORDER.indexOf(b.kind);
    const homeless = sleepers.filter((b) => b.place === null).sort((a, b) => rank(a) - rank(b) || (a.owner < b.owner ? -1 : 1));
    for (const bird of homeless) {
      let place = 0;
      while (taken.has(place)) place++;
      taken.add((bird.place = place));
    }
  };

  return {
    get: (key: string) => birds.get(key),
    delete: (key: string) => birds.delete(key),
    clear: () => birds.clear(),
    values: () => birds.values(),
    /** Which side the sleepers have the house on. */
    get wall() {
      return roost.wall;
    },

    /** Moves them all on. `cameFrom` is where a bird stood that its owner has just left at home. */
    move(world: World, me: Player, dt: number, still: boolean, cameFrom: (owner: PlayerId, kind: BirdId) => Spot | null): YardBird[] {
      // After sleep, or a while out of sight, they are simply where they would be by now.
      if (Math.abs(world.clock - clock) > 10) birds.clear();
      clock = world.clock;
      // Your own come first, so a full yard never hides them.
      const owners = [me, ...Object.values(world.players).filter((p) => p !== me)];
      const home = owners.flatMap((p) => (Object.keys(p.birds) as BirdId[]).filter((b) => b !== p.companion).map((kind) => ({ owner: p.id, kind, key: `${p.id}:${kind}` }))).slice(0, YARD_BIRDS);
      for (const [key, { owner, kind }] of birds) {
        // One that has just been picked is taken over by its owner, later in this same frame.
        if (!home.some((b) => b.key === key) && world.players[owner]?.companion !== kind) birds.delete(key);
      }
      const fresh = new Set<YardBird>();
      const here = home.map(({ owner, kind, key }) => {
        let bird = birds.get(key);
        if (!bird) {
          const from = cameFrom(owner, kind);
          birds.set(key, (bird = { owner, kind, ...(from ?? somewhere(world)), path: [], rest: Math.random() * 4, going: false, phase: Math.random() * 10, place: null, doze: 0, fade: 0 }));
          if (!from) fresh.add(bird);
        }
        return bird;
      });
      const sleepers = here.filter((b) => !upAtNight(b.kind));
      if (sleepers.length && bedtime(clock, 0)) makeBeds(world, sleepers);

      for (const bird of here) {
        bird.going = false;
        const abed = bird.place !== null && bedtime(clock, bird.place);
        if (abed) toBed(bird, fresh.has(bird));
        else if (bird.doze > 0) {
          bird.doze = Math.max(0, bird.doze - dt);
          bird.path = [];
        } else if (bird.place !== null && bedtime(clock, 0)) potter(bird);
        else if (bird.place !== null) getUp(bird);
        else potter(bird);
      }
      return here;

      function walk(bird: YardBird): void {
        const to = bird.path[0]!;
        const [dx, dy] = [to.x - bird.x, to.y - bird.y];
        const distance = Math.hypot(dx, dy);
        const step = SPEED * dt;
        if (distance <= step) {
          Object.assign(bird, bird.path.shift());
          return;
        }
        bird.going = true;
        bird.x += (dx / distance) * step;
        bird.y += (dy / distance) * step;
      }

      function toBed(bird: YardBird, already: boolean): void {
        // With the whole yard full of furniture, it sleeps where it is.
        const bed = roost.spots[bird.place!] ?? bird;
        const there = Math.hypot(bed.x - bird.x, bed.y - bird.y) < 0.5;
        if (already) Object.assign(bird, { x: bed.x, y: bed.y, doze: DOZED });
        else if (bird.fade > 0) {
          bird.fade = Math.max(0, bird.fade - dt / FADE_SECONDS);
          if (bird.fade <= 0.5) Object.assign(bird, { x: bed.x, y: bed.y, doze: DOZED });
        } else if (there) bird.doze = Math.min(DOZED, bird.doze + dt);
        else if (still) bird.fade = 1;
        else if (bird.doze > 0) bird.doze = Math.max(0, bird.doze - dt * 3);
        else {
          const end = bird.path.at(-1);
          if (!end || end.x !== bed.x || end.y !== bed.y) bird.path = wayTo(world, bird, bed);
          walk(bird);
        }
      }

      /** Off into the yard, whoever is standing there, and its place in bed is free again. */
      function getUp(bird: YardBird): void {
        bird.fade = 0;
        if (!bird.path.length) bird.path = wayTo(world, bird, somewhere(world));
        walk(bird);
        if (!bird.path.length) bird.place = null;
      }

      function potter(bird: YardBird): void {
        // They stop for a visitor.
        if (Math.hypot(me.x - bird.x, me.y - bird.y) < 40) bird.rest = Math.max(bird.rest, 1.2);
        else if ((bird.rest -= dt) <= 0) {
          if (bird.path.length) walk(bird);
          if (!bird.path.length) Object.assign(bird, { path: wayTo(world, bird, somewhere(world)), rest: 2 + Math.random() * 5 });
        }
      }
    },
  };
}
