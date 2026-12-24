import type { BarState } from '../../logic/mechanics/bar';
import type { MinigameRenderer } from './types';
import { drawZoneMeter } from './zoneMeter';

export const barRenderer: MinigameRenderer<BarState> = {
  draw(b, s) {
    drawZoneMeter(b, s);
    // Catch progress.
    b(8, 126, 74, 5, '#fbe8c6');
    b(9, 127, Math.round(Math.max(0, Math.min(1, s.prog)) * 72), 3, '#ffd166');
  },
  // Holding is the whole game, so presses add nothing to the instructions.
  tally: () => null,
};
