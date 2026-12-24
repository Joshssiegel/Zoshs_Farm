import { HITS_TO_LAND, MISSES_TO_LOSE, type TimingState } from '../../logic/mechanics/timing';
import type { MinigameRenderer } from './types';
import { drawZoneMeter } from './zoneMeter';

export const timingRenderer: MinigameRenderer<TimingState> = {
  draw: drawZoneMeter,
  tally: (s) => `Hits ${s.hits}/${HITS_TO_LAND} · Misses ${s.misses}/${MISSES_TO_LOSE}`,
};
