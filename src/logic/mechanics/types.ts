export type MechanicEvent =
  | { type: 'hit'; hits: number }
  | { type: 'miss' }
  | { type: 'bell'; hits: number };

export type Outcome = 'playing' | 'caught' | 'escaped';

/** What every mini-game provides. `S` is its plain, serializable state. */
export interface Mechanic<S> {
  create(level: number): S;
  press(state: S): { state: S; events: MechanicEvent[] };
  update(state: S, dt: number, holding: boolean): S;
  outcome(state: S): Outcome;
}
