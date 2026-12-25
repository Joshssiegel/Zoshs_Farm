import { bar, type BarState } from './bar';
import { peal, rhythm, type RhythmState } from './rhythm';
import { timing, type TimingState } from './timing';
import type { Mechanic } from './types';

export interface MechanicStates {
  timing: TimingState;
  bar: BarState;
  rhythm: RhythmState;
  peal: RhythmState;
}

/** To add a mechanic: write its module, then add it to `MechanicStates` and `MECHANICS`. */
export const MECHANICS: { [K in keyof MechanicStates]: Mechanic<MechanicStates[K]> } = { timing, bar, rhythm, peal };

export type MechanicId = keyof MechanicStates;

export type Minigame = {
  [K in MechanicId]: { mechanic: K; state: MechanicStates[K] };
}[MechanicId];
