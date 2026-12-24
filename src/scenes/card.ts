import { FISH } from '../logic/fish';
import type { Fishing } from '../logic/fishing';
import { drawFish, FISH_HEIGHT, FISH_WIDTH } from './fishSprites';
import { element } from './hud';
import { canvasPaint } from './pixels';

/** How long the card ignores its button, so the last frantic tap of a mini-game cannot close it. */
const GUARD_MS = 400;

/** The catch card. Shown for the caught phase, with one button to go back to the pond. */
export function createCard(onKeep: () => void) {
  const card = element('card');
  const fresh = element('cnew');
  const name = element('cname');
  const info = element('cinfo');
  const count = element('ccount');
  const level = element('clevel');
  const keep = element<HTMLButtonElement>('keep');
  const canvas = element<HTMLCanvasElement>('fc');
  canvas.width = FISH_WIDTH;
  canvas.height = FISH_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  let guard = 0;
  // A tap that starts inside the guard does not count, even if the finger lifts after it.
  let early = false;
  card.addEventListener('pointerdown', () => (early = keep.disabled), { capture: true });
  keep.addEventListener('click', (e) => {
    if (!early || e.detail === 0) onKeep();
  });

  return {
    show(fishing: Fishing) {
      card.hidden = fishing.phase !== 'caught';
      window.clearTimeout(guard);
      if (fishing.phase !== 'caught') return;
      // A disabled button takes neither taps nor Enter or Space.
      keep.disabled = true;
      guard = window.setTimeout(() => (keep.disabled = false), GUARD_MS);

      const fish = FISH[fishing.fishId];
      fresh.hidden = fishing.count !== 1;
      name.textContent = fish.name;
      info.textContent = `${fish.rarity} · +${fish.xp} XP`;
      count.textContent = `Caught ${fishing.count}`;
      level.hidden = !fishing.levelUp;
      ctx.clearRect(0, 0, FISH_WIDTH, FISH_HEIGHT);
      drawFish(canvasPaint(ctx), fishing.fishId);
    },
  };
}
