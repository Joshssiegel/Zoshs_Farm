import type { MechanicId, MechanicStates, Minigame } from '../../logic/mechanics';
import type { Paint } from '../pixels';
import { barRenderer } from './bar';
import { rhythmRenderer } from './rhythm';
import { timingRenderer } from './timing';
import type { MinigameRenderer } from './types';

/** A new mechanic needs one renderer here; the compiler insists on it. */
const RENDERERS: { [K in MechanicId]: MinigameRenderer<MechanicStates[K]> } = {
  timing: timingRenderer,
  bar: barRenderer,
  rhythm: rhythmRenderer,
  peal: rhythmRenderer,
};

/** The renderer for a mini-game, with its state type erased: the registry keeps the pairs matched. */
function rendererFor(mechanic: MechanicId): MinigameRenderer<unknown> {
  return RENDERERS[mechanic] as MinigameRenderer<unknown>;
}

export function drawMinigame(paint: Paint, { mechanic, state }: Minigame): void {
  rendererFor(mechanic).draw(paint, state);
}

export function minigameTally({ mechanic, state }: Minigame): string | null {
  return rendererFor(mechanic).tally(state);
}
