import { DAY_MINUTES, darkness, EVENING, isNight, minuteOfDay, MINUTES_PER_SECOND, nextTime } from './clock';
import { hash2 } from './random';

/**
 * Paper lanterns: the ones that rise over the square during the Lantern Festival, and the wish lanterns
 * people let go afterwards. Where each one is follows from the clock alone, so every phone on a
 * shared farm sees the same sky, and someone who walks in late sees it as it is by then.
 */
export interface Lantern {
  /** Where it was let go, in pixels, and when, in game minutes. */
  x: number;
  y: number;
  at: number;
  /** Which paper it is made of. Any whole number. */
  paper: number;
  /** Let go along with someone else's: it catches up with theirs, and stays `lane` places beside it. */
  party?: Lantern;
  lane?: number;
}

/** When a festival began and when its last lantern goes up, in game minutes. */
export interface Festival {
  from: number;
  until: number;
}

/** Real seconds from letting go to the last twinkle. */
export const LANTERN_SECONDS = 24;
/** How high it gets, in pixels: a little less than a phone shows above its player. */
const HEIGHT = 175;
/** Two minutes, long enough to walk over from anywhere in the valley. */
export const FESTIVAL_MINUTES = 240;
/** Seconds in which evening falls. The first lantern waits for it. */
export const DUSK_SECONDS = 5;
/** Lanterns that go up almost together at the start, and seconds between those and the later ones. */
const OPENING = 26;
const OPENING_GAP = 0.22;
const GAP = 0.8;
/** Two people's lanterns this many seconds apart go up as one party. */
const TOGETHER = 4;
const CATCH_UP = 6;
const LANE = 15;
/** How wide the lanterns spread out on the way up, in pixels. */
const WANDER = 60;

/** The middle of the town square, by the big tree, and how far the festival spreads, in pixels. */
const SQUARE = { x: 66 * 16, y: 45 * 16, w: 200, h: 90 };

export const ageOf = (lantern: Lantern, clock: number): number => (clock - lantern.at) / MINUTES_PER_SECOND;

/** The time a festival starts at: now if there is night enough left, otherwise the coming evening. */
export function festivalTime(clock: number): number {
  return isNight(clock) && isNight(clock + FESTIVAL_MINUTES / 2) ? clock : nextTime(clock, EVENING + 60);
}

/** Every festival lantern in the air. */
export function festivalLanterns({ from, until }: Festival, clock: number): Lantern[] {
  const seconds = (clock - from) / MINUTES_PER_SECOND - DUSK_SECONDS;
  const lanterns: Lantern[] = [];
  const goes = (i: number) => (i < OPENING ? i * OPENING_GAP : OPENING * OPENING_GAP + (i - OPENING) * GAP);
  const last = (until - from) / MINUTES_PER_SECOND - DUSK_SECONDS;
  const oldest = seconds - LANTERN_SECONDS;
  const first = Math.max(0, oldest < OPENING * OPENING_GAP ? 0 : OPENING + Math.floor((oldest - OPENING * OPENING_GAP) / GAP));
  for (let i = first; goes(i) <= Math.min(seconds, last); i++) {
    if (goes(i) < oldest) continue;
    // Thicker towards the tree.
    const across = hash2(i, 1, 90) + hash2(i, 2, 90) - 1;
    lanterns.push({
      x: Math.round(SQUARE.x + across * SQUARE.w), y: Math.round(SQUARE.y + (hash2(i, 3, 90) - 0.5) * SQUARE.h),
      at: from + (DUSK_SECONDS + goes(i)) * MINUTES_PER_SECOND, paper: i,
    });
  }
  return lanterns;
}

/** Adds a wish lantern to those in the air. One let go soon after someone else's joins it. */
export function addWish<L extends Lantern & { by: string }>(lanterns: readonly L[], wish: L): L[] {
  const air = lanterns.filter((l) => ageOf(l, wish.at) < LANTERN_SECONDS && l.at <= wish.at);
  const near = air.findLast((l) => l.by !== wish.by && ageOf(l, wish.at) <= TOGETHER);
  if (near) {
    const party = near.party ?? near;
    const members = air.filter((l) => l === party || l.party === party);
    if (!members.some((l) => l.by === wish.by)) {
      // The nearest place that is free, on the side they are on if there are two.
      const side = wish.x < party.x ? -1 : 1;
      let lane = side;
      while (members.some((l) => l.lane === lane)) lane = lane === Math.abs(lane) * side ? -lane : (Math.abs(lane) + 1) * side;
      wish = { ...wish, party, lane };
    }
  }
  return [...air, wish];
}

/** How high a lantern is after so many seconds: held for a moment, then slowly up, slower as it gets far. */
function heightAt(age: number): number {
  const t = Math.min(1, Math.max(0, (age - 0.5) / (LANTERN_SECONDS - 0.5)));
  // Gathers way in the first tenth.
  const eased = t < 0.1 ? (t * t) / 0.2 : t - 0.05;
  return (HEIGHT * eased * (1.35 - 0.35 * eased)) / (0.95 * (1.35 - 0.35 * 0.95));
}

/** Where a lantern is. With `still`, it only lifts a little and does not sway. */
export function lanternAt(lantern: Lantern, clock: number, still = false): { x: number; y: number } {
  const age = Math.max(0, ageOf(lantern, clock));
  const lift = still ? 0.3 : 1;
  let x = lantern.x;
  let y = lantern.y - heightAt(age) * lift;
  if (lantern.party) {
    const k = Math.min(1, age / CATCH_UP);
    const pull = k * k * (3 - 2 * k);
    x += (lantern.party.x + (lantern.lane ?? 0) * LANE - x) * pull;
    y += (lantern.party.y - heightAt(ageOf(lantern.party, clock)) * lift - y) * pull;
  }
  // Each party finds its own way up, so one person's lanterns do not follow each other in a line.
  const lead = lantern.party ?? lantern;
  x += (hash2(Math.round(lead.at * 10), lead.x, 91) - 0.5) * WANDER * Math.min(1, age / LANTERN_SECONDS);
  // One breeze for all of them, so neighbours sway together.
  if (!still) x += Math.sin((clock / MINUTES_PER_SECOND) * 0.9 + lantern.x * 0.012) * 3.5 * Math.min(1, age / 3);
  return { x, y };
}

/**
 * The clock to show while evening falls, `t` from 0 to 1. The world's own clock is already at `clock`;
 * the sky runs through the last of `before`'s afternoon to catch up.
 */
export function duskClock(before: number, clock: number, t: number): number {
  const start = Math.max(before, clock - minuteOfDay(clock) + 17.25 * 60);
  return t >= 1 || start >= clock ? clock : start + (clock - start) * t;
}

/** Whether moving the clock from one to the other should be seen as evening falling. */
export function fallsDark(before: number, clock: number): boolean {
  return clock - before > 30 && clock - before < DAY_MINUTES && !isNight(before) && darkness(clock) > darkness(before);
}
