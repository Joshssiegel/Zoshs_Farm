import type { SaveData } from '../state/save';
import { FISH, type FishId } from './fish';

export function levelFor(xp: number): number {
  return 1 + Math.floor(xp / 60);
}

export function totalCatches(save: SaveData): number {
  return Object.values(save.caught).reduce((sum, n) => sum + n, 0);
}

export interface CatchResult {
  save: SaveData;
  /** How many of this fish have been caught, including this one. */
  count: number;
  levelUp: boolean;
}

export function recordCatch(save: SaveData, fishId: FishId): CatchResult {
  const count = (save.caught[fishId] ?? 0) + 1;
  const xp = save.xp + FISH[fishId].xp;
  return {
    save: { ...save, xp, caught: { ...save.caught, [fishId]: count } },
    count,
    levelUp: levelFor(xp) > levelFor(save.xp),
  };
}
