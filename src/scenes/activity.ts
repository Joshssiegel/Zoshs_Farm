import type { BirdId } from '../logic/birds';
import type { Session } from '../session/session';
import type { WorldEvent } from '../world/state';
import type { Card } from './card';
import type { Hud } from './hud';
import type { Input } from './input';
import type { Sound } from './sound';

/** What a close-up mini-game is given to work with. */
export interface Stage {
  session: Session;
  hud: Hud;
  card: Card;
  sound: Sound;
  input: Input;
  reducedMotion(): boolean;
  /** Goes back to the world. */
  leave(): void;
  /** Goes back with a new bird, to name it and choose whether it comes along. */
  welcome(bird: BirdId): void;
}

/**
 * A close-up mini-game drawn on the 90x160 grid. It reads the world and sends commands like any
 * other part of the screen, and the world carries on around it.
 */
export interface Activity {
  /** Nothing would be lost by stopping now. */
  readonly idle: boolean;
  press(): void;
  update(dt: number): void;
  /** What happened in the world since the last frame. */
  hear(events: readonly WorldEvent[]): void;
  draw(ctx: CanvasRenderingContext2D, now: number): void;
  /** Called once, however it ends. */
  close(): void;
}
