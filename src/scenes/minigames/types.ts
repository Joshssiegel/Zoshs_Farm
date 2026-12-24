import type { Paint } from '../pixels';

/** How one mechanic looks. `S` is the logic layer's state for it, which is all it may draw from. */
export interface MinigameRenderer<S> {
  draw(paint: Paint, state: S): void;
  /** The status line after the player's latest press, or null to leave it as it is. */
  tally(state: S): string | null;
}
