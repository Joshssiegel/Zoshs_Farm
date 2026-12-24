import { press, update, type Fishing, type FishingEvent, type FishingStep } from '../src/logic/fishing';
import { defaultSave, type SaveData } from '../src/state/save';

/** Plays a fishing session the way a scene would, collecting events. */
export function session(random: () => number = () => 0, save: SaveData = defaultSave()) {
  const s = {
    fishing: { phase: 'idle' } as Fishing,
    save,
    events: [] as FishingEvent[],
    apply(step: FishingStep) {
      s.fishing = step.fishing;
      s.save = step.save;
      s.events.push(...step.events);
    },
    press() {
      s.apply(press(s.fishing, s.save, random));
    },
    /** Advances `seconds` of game time in frames of 1/hz. */
    wait(seconds: number, holding = false, hz = 60) {
      for (let i = 0; i < Math.round(seconds * hz); i++) {
        s.apply(update(s.fishing, s.save, 1 / hz, holding, random));
      }
    },
  };
  return s;
}
