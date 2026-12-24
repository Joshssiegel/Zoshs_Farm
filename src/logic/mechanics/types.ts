export type MechanicEvent =
  | { type: 'hit'; hits: number }
  | { type: 'miss' }
  | { type: 'bell'; hits: number };

export type Outcome = 'playing' | 'caught' | 'escaped';

/** What every mini-game provides. `S` is its plain, serializable state. */
export interface Mechanic<S> {
  /** `random` gives numbers in [0, 1). Keep a seed in the state if the round needs more of them. */
  create(level: number, random: () => number): S;
  press(state: S): { state: S; events: MechanicEvent[] };
  update(state: S, dt: number, holding: boolean): S;
  outcome(state: S): Outcome;
}
