import type { RhythmState } from '../../logic/mechanics/rhythm';
import type { MinigameRenderer } from './types';

/** Grid pixels a bell usually travels each second, and where the line it crosses is. */
const SPEED = 34;
const LINE_X = 17;

export const rhythmRenderer: MinigameRenderer<RhythmState> = {
  draw(b, s) {
    b(4, 130, 82, 15, '#6b4226');
    b(LINE_X, 128, 2, 19, '#fff');
    for (const note of s.notes) {
      const x = LINE_X + 1 + (note.at - s.t) * SPEED * s.pace;
      if (note.done || x <= 5 || x >= 82) continue;
      b(x - 3, 134, 7, 6, '#ffd166');
      b(x - 1, 132, 3, 2, '#ffd166');
      b(x - 1, 140, 3, 2, '#8a6a1f');
    }
  },
  tally: (s) => `Bells ${s.hits}/${s.notes.length}`,
};
