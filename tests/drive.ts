import type { Water } from '../src/logic/fish';
import { press, update, type Fishing, type FishingEvent, type FishingStep } from '../src/logic/fishing';
import { catchResult, type Angler } from '../src/logic/progress';

export const novice = (): Angler => ({ xp: 0, caught: {} });

/** Plays a fishing session the way a scene would, recording catches and collecting events. */
export function session(random: () => number = () => 0, angler: Angler = novice(), night = false, water: Water = 'pond') {
  const s = {
    fishing: { phase: 'idle' } as Fishing,
    angler,
    events: [] as FishingEvent[],
    apply(step: FishingStep) {
      s.fishing = step.fishing;
      s.events.push(...step.events);
      for (const e of step.events) {
        if (e.type !== 'landed') continue;
        const { xp, count } = catchResult(s.angler, e.fishId);
        s.angler = { xp, caught: { ...s.angler.caught, [e.fishId]: count } };
      }
    },
    press() {
      s.apply(press(s.fishing, s.angler, random));
    },
    /** Advances `seconds` of game time in frames of 1/hz. */
    wait(seconds: number, holding = false, hz = 60) {
      for (let i = 0; i < Math.round(seconds * hz); i++) {
        s.apply(update(s.fishing, s.angler, 1 / hz, holding, random, { water, night }));
      }
    },
  };
  return s;
}
