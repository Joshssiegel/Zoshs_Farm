import { ease, MAX_EASE } from './ease';
import type { Mechanic } from './types';

/** Simulated in fixed steps, so it plays the same at every frame rate. */
const STEP = 1 / 60;

/** Pushes and speeds are in track widths per second. */
const HOLD_PUSH = 2.6;
const DRIFT = 1.8;
/** A tap always sends the marker right at least this fast, so quick tapping works as well as holding. */
const TAP_KICK = 0.4;
const DRAG = 0.95;

/** Catch progress per second, in and out of the zone. */
const GAIN = 0.42;
const LOSS = 0.14;

/** The zone rests this long before its first dart. */
const FIRST_REST = 0.8;
const MIN_DART = 0.15;

/** The zone is small, fast and restless at level 1, and settles down by the last easing step. */
const HARDEST = { zone: 0.18, speed: 0.9, rest: 0.65 };
const EASIEST = { zone: 0.3, speed: 0.5, rest: 1 };

export interface BarState {
  /** Time received but not yet simulated (less than one step). */
  pending: number;
  /** Player marker, 0 to 1. */
  pos: number;
  vel: number;
  /** Centre of the green zone, 0 to 1. It darts to `target`, rests, then picks another. */
  center: number;
  target: number;
  /** Seconds left before the next dart; 0 while darting. */
  resting: number;
  /** Position in this round's random sequence. */
  seed: number;
  zone: number;
  speed: number;
  /** Average rest between darts, in seconds. */
  rest: number;
  /** Catch progress: 1 lands the fish, 0 loses it. */
  prog: number;
}

function outcome(s: BarState) {
  return s.prog >= 1 ? 'caught' : s.prog <= 0 ? 'escaped' : 'playing';
}

/** The next number in [0, 1) of a seeded sequence (mulberry32), which keeps the state replayable. */
function nextRandom(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let x = Math.imul(next ^ (next >>> 15), next | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return { value: ((x ^ (x >>> 14)) >>> 0) / 2 ** 32, seed: next };
}

/** A spot at least `MIN_DART` away that keeps the whole zone on the track. */
function pickTarget(center: number, zone: number, roll: number): number {
  const low = zone / 2;
  const high = 1 - zone / 2;
  const leftRoom = Math.max(0, center - MIN_DART - low);
  const rightRoom = Math.max(0, high - center - MIN_DART);
  const along = roll * (leftRoom + rightRoom);
  return along < leftRoom ? low + along : center + MIN_DART + (along - leftRoom);
}

type Zone = Pick<BarState, 'center' | 'target' | 'resting' | 'seed'>;

function moveZone(s: BarState): Zone {
  const { center, target, resting, seed } = s;
  if (resting > 0) {
    if (resting > STEP) return { center, target, seed, resting: resting - STEP };
    const roll = nextRandom(seed);
    return { center, target: pickTarget(center, s.zone, roll.value), seed: roll.seed, resting: 0 };
  }
  const distance = target - center;
  const reach = s.speed * STEP;
  if (Math.abs(distance) > reach) return { center: center + Math.sign(distance) * reach, target, seed, resting: 0 };
  const roll = nextRandom(seed);
  return { center: target, target, seed: roll.seed, resting: s.rest * (0.5 + roll.value) };
}

function step(s: BarState, holding: boolean): BarState {
  const zone = moveZone(s);
  let vel = (s.vel + (holding ? HOLD_PUSH : -DRIFT) * STEP) * DRAG;
  let pos = s.pos + vel * STEP;
  if (pos < 0 || pos > 1) {
    pos = Math.max(0, Math.min(1, pos));
    vel = 0;
  }
  const prog = s.prog + (Math.abs(pos - zone.center) < s.zone / 2 ? GAIN : -LOSS) * STEP;
  return { ...s, ...zone, vel, pos, prog };
}

export const bar: Mechanic<BarState> = {
  create(level, random) {
    const eased = ease(level) / MAX_EASE;
    const between = (key: keyof typeof HARDEST) => HARDEST[key] + (EASIEST[key] - HARDEST[key]) * eased;
    return {
      pending: 0,
      pos: 0.5,
      vel: 0,
      center: 0.5,
      target: 0.5,
      resting: FIRST_REST,
      seed: Math.floor(random() * 2 ** 32),
      zone: between('zone'),
      speed: between('speed'),
      rest: between('rest'),
      prog: 0.3,
    };
  },
  press: (s) => ({ state: { ...s, vel: Math.max(s.vel, 0) + TAP_KICK }, events: [] }),
  update(state, dt, holding) {
    let s = state;
    let pending = s.pending + dt;
    // The tolerance stops float error from postponing a step, e.g. 1/120 + 1/120.
    while (pending >= STEP - 1e-9 && outcome(s) === 'playing') {
      s = step(s, holding);
      pending -= STEP;
    }
    return { ...s, pending };
  },
  outcome,
};
