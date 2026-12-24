import type { SaveData } from '../state/save';
import { FISH, pickFish, type FishId } from './fish';
import { MECHANICS, type MechanicId, type Minigame } from './mechanics';
import type { Mechanic, MechanicEvent } from './mechanics/types';
import { levelFor, recordCatch } from './progress';

export const CAST_SECONDS = 0.5;
/** Longest step one `update` will simulate, so a stalled tab does not skip the game. */
export const MAX_DT = 0.05;

export type Fishing =
  | { phase: 'idle' }
  | { phase: 'casting'; t: number }
  | { phase: 'waiting'; t: number; wait: number }
  | { phase: 'bite'; fishId: FishId }
  | { phase: 'minigame'; fishId: FishId; minigame: Minigame }
  | { phase: 'caught'; fishId: FishId; count: number; levelUp: boolean }
  | { phase: 'escaped'; fishId: FishId };

export type FishingEvent =
  | { type: 'cast' }
  | { type: 'bite'; fishId: FishId }
  | MechanicEvent
  | { type: 'landed'; fishId: FishId; levelUp: boolean }
  | { type: 'escaped'; fishId: FishId };

export interface FishingStep {
  fishing: Fishing;
  save: SaveData;
  events: FishingEvent[];
}

export function createFishing(): Fishing {
  return { phase: 'idle' };
}

/** No round under way: nothing is lost by interrupting now. */
export function isBetweenRounds(phase: Fishing['phase']): boolean {
  return phase === 'idle' || phase === 'escaped';
}

/** The registry entry for a mechanic, with its state type erased: the machine never looks inside. */
function mechanicFor(id: MechanicId): Mechanic<unknown> {
  return MECHANICS[id] as Mechanic<unknown>;
}

/** Stores the mini-game's new state and ends the fight if it is decided. */
function settle(
  fishId: FishId,
  mechanic: MechanicId,
  state: unknown,
  save: SaveData,
  events: FishingEvent[],
): FishingStep {
  const outcome = mechanicFor(mechanic).outcome(state);
  if (outcome === 'playing') {
    const minigame = { mechanic, state } as Minigame;
    return { fishing: { phase: 'minigame', fishId, minigame }, save, events };
  }
  if (outcome === 'escaped') {
    return { fishing: { phase: 'escaped', fishId }, save, events: [...events, { type: 'escaped', fishId }] };
  }
  const { save: next, count, levelUp } = recordCatch(save, fishId);
  return {
    fishing: { phase: 'caught', fishId, count, levelUp },
    save: next,
    events: [...events, { type: 'landed', fishId, levelUp }],
  };
}

export function press(fishing: Fishing, save: SaveData, random: () => number): FishingStep {
  switch (fishing.phase) {
    case 'idle':
    case 'escaped':
      return { fishing: { phase: 'casting', t: 0 }, save, events: [{ type: 'cast' }] };
    case 'bite': {
      const { mechanic } = FISH[fishing.fishId];
      const state = mechanicFor(mechanic).create(levelFor(save.xp), random);
      return settle(fishing.fishId, mechanic, state, save, []);
    }
    case 'minigame': {
      const { mechanic, state } = fishing.minigame;
      const result = mechanicFor(mechanic).press(state);
      return settle(fishing.fishId, mechanic, result.state, save, result.events);
    }
    default:
      return { fishing, save, events: [] };
  }
}

/** Leaves the catch screen. Separate from `press` so a stray tap cannot skip it. */
export function dismiss(fishing: Fishing): Fishing {
  return fishing.phase === 'caught' ? createFishing() : fishing;
}

export function update(
  fishing: Fishing,
  save: SaveData,
  dt: number,
  holding: boolean,
  random: () => number,
): FishingStep {
  const step = Math.min(dt, MAX_DT);
  const same = (next: Fishing): FishingStep => ({ fishing: next, save, events: [] });
  if (fishing.phase === 'casting') {
    const t = fishing.t + step;
    return same(t < CAST_SECONDS ? { phase: 'casting', t } : { phase: 'waiting', t: 0, wait: 1.5 + random() * 3 });
  }
  if (fishing.phase === 'waiting') {
    const t = fishing.t + step;
    if (t <= fishing.wait) return same({ ...fishing, t });
    const fishId = pickFish(random(), save.settings.night).id;
    return { fishing: { phase: 'bite', fishId }, save, events: [{ type: 'bite', fishId }] };
  }
  if (fishing.phase === 'minigame') {
    const { mechanic, state } = fishing.minigame;
    return settle(fishing.fishId, mechanic, mechanicFor(mechanic).update(state, step, holding), save, []);
  }
  return same(fishing);
}
