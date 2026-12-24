import { ease, zoneWidth } from './ease';
import type { Mechanic } from './types';

/** The prototype applies its drag once per frame at 60 fps, so simulate in exactly those steps. */
const STEP = 1 / 60;

export interface BarState {
  t: number;
  /** Time received but not yet simulated (less than one step). */
  pending: number;
  /** Player marker, 0 to 1. */
  pos: number;
  vel: number;
  /** Centre of the moving green zone, 0 to 1. */
  center: number;
  zone: number;
  speed: number;
  /** Catch progress: 1 lands the fish, 0 loses it. */
  prog: number;
}

function outcome(s: BarState) {
  return s.prog >= 1 ? 'caught' : s.prog <= 0 ? 'escaped' : 'playing';
}

function step(s: BarState, holding: boolean): BarState {
  const t = s.t + STEP;
  const center = 0.5 + 0.28 * Math.sin(t * s.speed * 1.7);
  let vel = (s.vel + (holding ? 2.2 : -2.2) * STEP) * 0.95;
  let pos = s.pos + vel * STEP;
  if (pos < 0 || pos > 1) {
    pos = Math.max(0, Math.min(1, pos));
    vel = 0;
  }
  const prog = s.prog + (Math.abs(pos - center) < s.zone / 2 ? 0.22 : -0.12) * STEP;
  return { ...s, t, center, vel, pos, prog };
}

export const bar: Mechanic<BarState> = {
  create: (level) => ({
    t: 0,
    pending: 0,
    pos: 0.5,
    vel: 0,
    center: 0.5,
    zone: zoneWidth(level),
    speed: 0.7 - ease(level) * 0.03,
    prog: 0.3,
  }),
  press: (state) => ({ state, events: [] }),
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
