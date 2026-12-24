import { FISH } from '../logic/fish';
import type { Fishing } from '../logic/fishing';

/** The status line for the moment a phase begins. */
export function phaseMessage(fishing: Fishing): string {
  switch (fishing.phase) {
    case 'idle':
      return 'Tap the water to cast.';
    case 'casting':
    case 'waiting':
      return 'Waiting for a bite...';
    case 'bite':
      return `A bite! ${FISH[fishing.fishId].how} Tap to start.`;
    case 'minigame':
      return FISH[fishing.fishId].how;
    case 'caught':
      return 'Nice catch!';
    case 'escaped':
      return 'It got away. Tap to cast again.';
  }
}
