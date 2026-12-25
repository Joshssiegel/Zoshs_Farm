import { itemImage } from '../art/things';
import { isNight } from '../logic/clock';
import { FISH, WATER_NAMES, type Water } from '../logic/fish';
import { createFishing, dismiss, isBetweenRounds, press, update, type Fishing, type FishingStep } from '../logic/fishing';
import { levelFor } from '../logic/progress';
import { myself } from '../session/session';
import type { Activity, Stage } from './activity';
import { phaseMessage } from './messages';
import { drawMinigame, minigameTally } from './minigames';
import { canvasPaint } from './pixels';
import { drawPond } from './scenery';

/** After a fish gets away, how long taps are ignored, so one meant for the last bell does not cast again unseen. */
const GUARD_MS = 700;

/** Fishing, wherever there is water. The rules all live in `logic/fishing.ts`. */
export function startFishing(stage: Stage, water: Water): Activity {
  const { session, hud, card, sound, input } = stage;
  let fishing: Fishing = createFishing();
  let lostAt = -Infinity;
  const night = () => isNight(session.world.clock);

  const apply = ({ fishing: next, events }: FishingStep) => {
    const changed = next.phase !== fishing.phase;
    fishing = next;
    sound.fishing(events);
    for (const event of events) if (event.type === 'landed') session.send({ type: 'landFish', fish: event.fishId });
    if (changed) {
      if (fishing.phase === 'escaped') lostAt = performance.now();
      hud.say(fishing.phase === 'idle' ? `${WATER_NAMES[water]}. Tap the water to cast.` : phaseMessage(fishing));
      hud.allowCollection(isBetweenRounds(fishing.phase));
      // A bite waits for you, but a mini-game would be lost while you type.
      hud.allowChat(fishing.phase !== 'minigame');
      if (fishing.phase === 'caught') showCatch(fishing);
      else card.hide();
    } else if (fishing.phase === 'minigame' && events.length > 0) {
      const tally = minigameTally(fishing.minigame);
      if (tally !== null) hud.say(tally);
    }
  };

  const showCatch = ({ fishId, count, levelUp }: Fishing & { phase: 'caught' }) => {
    const fish = FISH[fishId];
    card.show({
      badge: count === 1 ? 'New fish!' : null,
      name: fish.name,
      image: itemImage(fishId),
      info: `${fish.rarity} · +${fish.xp} XP`,
      detail: `Caught ${count}`,
      extra: levelUp ? `Level ${levelFor(myself(session).xp + fish.xp)}!` : null,
      buttons: [
        { label: 'Keep fishing', act: () => apply({ fishing: dismiss(fishing), events: [] }) },
        { label: 'Head back', act: stage.leave },
      ],
    });
  };

  hud.showAngler(myself(session));
  hud.allowCollection(true);
  hud.allowChat(true);
  hud.say(`${WATER_NAMES[water]}. Tap the water to cast.`);

  return {
    get idle() {
      return isBetweenRounds(fishing.phase);
    },
    press() {
      if (fishing.phase === 'escaped' && performance.now() - lostAt < GUARD_MS) return;
      apply(press(fishing, myself(session), Math.random));
    },
    update: (dt) => apply(update(fishing, myself(session), dt, input.holding(), Math.random, { water, night: night() })),
    hear(events) {
      if (events.some((e) => e.type === 'landed')) hud.showAngler(myself(session));
    },
    draw(ctx, now) {
      const paint = canvasPaint(ctx);
      drawPond(paint, fishing, now, night(), stage.reducedMotion(), water);
      if (fishing.phase === 'minigame') drawMinigame(paint, fishing.minigame);
    },
    close: () => card.hide(),
  };
}
