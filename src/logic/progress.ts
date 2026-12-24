import { FISH, type FishId } from './fish';

/** What fishing needs to know about a player. */
export interface Angler {
  xp: number;
  /** Lifetime catches of each fish, for the collection. */
  caught: Partial<Record<FishId, number>>;
}

export function levelFor(xp: number): number {
  return 1 + Math.floor(xp / 60);
}

export function totalCatches(angler: Angler): number {
  return Object.values(angler.caught).reduce((sum, n) => sum + n, 0);
}

export interface CatchResult {
  xp: number;
  /** How many of this fish have been caught, including this one. */
  count: number;
  levelUp: boolean;
}

/** What landing this fish does to the angler, without changing them. */
export function catchResult(angler: Angler, fishId: FishId): CatchResult {
  const xp = angler.xp + FISH[fishId].xp;
  return {
    xp,
    count: (angler.caught[fishId] ?? 0) + 1,
    levelUp: levelFor(xp) > levelFor(angler.xp),
  };
}
