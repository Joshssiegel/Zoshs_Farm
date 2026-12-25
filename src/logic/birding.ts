import { BIRDS, tasteFor, type BirdId, type Taste } from './birds';
import type { FishId, Rarity } from './fish';
import { MAX_DT } from './fishing';
import { roll } from './random';

/**
 * The bird mini-game: hold to reach out with the fish, and freeze whenever the bird looks up.
 * Getting there only earns the meal. Whether it stays is decided by `befriendChance`, by whoever
 * owns the world, and passed back in with `resolve`.
 */
export type Birding =
  | { phase: 'choosing' }
  | { phase: 'approach'; fish: FishId; reach: number; scares: number; mood: Mood; t: number; length: number; startled: number; seed: number }
  | { phase: 'eating'; fish: FishId; scares: number; t: number; befriended: boolean | null }
  | { phase: 'befriended'; fish: FishId }
  /** `fed` is null if the world never said how the meal went. */
  | { phase: 'left'; fish: FishId; fed: boolean | null };

/** `calm` is safe to move, `wary` is the warning, `watching` is when moving scares it. */
export type Mood = 'calm' | 'wary' | 'watching';

export type BirdingEvent = { type: 'reach' } | { type: 'wary' } | { type: 'scare' } | { type: 'fed'; scares: number } | { type: 'friend' } | { type: 'flew' };

export const MAX_SCARES = 3;
export const EATING_SECONDS = 1.6;
/** How long to wait to hear how it went. The line to a shared farm may have dropped. */
export const PATIENCE_SECONDS = 8;
/** Letting go this soon after it looks up still counts as holding still. */
const GRACE = 0.18;
const SCARE_SETBACK = 0.18;

/** Seconds of holding it takes to get there, and how long the bird stays calm, by rarity. */
const NERVES: Record<Rarity, { reach: number; calm: number; wary: number }> = {
  Common: { reach: 3.6, calm: 1.9, wary: 0.6 },
  Uncommon: { reach: 4.4, calm: 1.6, wary: 0.52 },
  Rare: { reach: 5.2, calm: 1.35, wary: 0.45 },
  Legendary: { reach: 6, calm: 1.15, wary: 0.4 },
};

/** A bird that fancies the fish is also easier to approach. */
const EAGER: Record<Taste, number> = { loves: 1.45, likes: 1.2, fine: 1, dislikes: 0.8 };

const calmFor = (bird: BirdId, fish: FishId, random: number) =>
  NERVES[BIRDS[bird].rarity].calm * EAGER[tasteFor(bird, fish)] * (0.65 + random * 0.7);

export function offer(bird: BirdId, fish: FishId, seed: number): Birding {
  const holder = { seed };
  const length = calmFor(bird, fish, roll(holder)) + 0.4;
  return { phase: 'approach', fish, reach: 0, scares: 0, mood: 'calm', t: 0, length, startled: 0, seed: holder.seed };
}

export function updateBirding(state: Birding, bird: BirdId, dt: number, holding: boolean): { birding: Birding; events: BirdingEvent[] } {
  const step = Math.min(dt, MAX_DT);
  if (state.phase === 'eating') {
    const t = state.t + step;
    if (t >= PATIENCE_SECONDS && state.befriended === null) return { birding: { phase: 'left', fish: state.fish, fed: null }, events: [{ type: 'flew' }] };
    if (t < EATING_SECONDS || state.befriended === null) return { birding: { ...state, t }, events: [] };
    return state.befriended
      ? { birding: { phase: 'befriended', fish: state.fish }, events: [{ type: 'friend' }] }
      : { birding: { phase: 'left', fish: state.fish, fed: true }, events: [{ type: 'flew' }] };
  }
  if (state.phase !== 'approach') return { birding: state, events: [] };

  const nerves = NERVES[BIRDS[bird].rarity];
  const s = { ...state, t: state.t + step, startled: Math.max(0, state.startled - step) };
  const events: BirdingEvent[] = [];
  if (s.t >= s.length) {
    s.t = 0;
    if (s.mood === 'calm') {
      s.mood = 'wary';
      s.length = nerves.wary;
      events.push({ type: 'wary' });
    } else if (s.mood === 'wary') {
      s.mood = 'watching';
      s.length = 0.8 + roll(s) * 0.7;
    } else {
      s.mood = 'calm';
      s.length = calmFor(bird, s.fish, roll(s));
    }
  }
  if (s.mood === 'watching' && holding && s.t > GRACE && s.startled === 0) {
    s.scares += 1;
    s.startled = 0.9;
    s.reach = Math.max(0, s.reach - SCARE_SETBACK);
    events.push({ type: 'scare' });
    if (s.scares >= MAX_SCARES) {
      return { birding: { phase: 'left', fish: s.fish, fed: false }, events: [...events, { type: 'flew' }] };
    }
  } else if (holding && s.startled === 0 && s.mood !== 'watching') {
    s.reach = Math.min(1, s.reach + step / nerves.reach);
  }
  if (s.reach >= 1) {
    events.push({ type: 'fed', scares: s.scares });
    return { birding: { phase: 'eating', fish: s.fish, scares: s.scares, t: 0, befriended: null }, events };
  }
  return { birding: s, events };
}

/** Tells the mini-game how the meal went. */
export function resolve(state: Birding, befriended: boolean): Birding {
  return state.phase === 'eating' ? { ...state, befriended } : state;
}
