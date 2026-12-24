import { FISH } from '../logic/fish';
import type { Fishing } from '../logic/fishing';
import { drawFish, FISH_HEIGHT, FISH_WIDTH } from './fishSprites';
import { element } from './hud';
import { canvasPaint } from './pixels';

/** The catch card. Shown for the caught phase, with one button to go back to the pond. */
export function createCard(onKeep: () => void) {
  const card = element('card');
  const name = element('cname');
  const info = element('cinfo');
  const canvas = element<HTMLCanvasElement>('fc');
  canvas.width = FISH_WIDTH;
  canvas.height = FISH_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  element('keep').addEventListener('click', onKeep);

  return {
    show(fishing: Fishing) {
      card.hidden = fishing.phase !== 'caught';
      if (fishing.phase !== 'caught') return;
      const fish = FISH[fishing.fishId];
      name.textContent = fish.name;
      info.textContent = `${fish.rarity} · +${fish.xp} XP · caught ${fishing.count}${fishing.levelUp ? ' · Level up!' : ''}`;
      ctx.clearRect(0, 0, FISH_WIDTH, FISH_HEIGHT);
      drawFish(canvasPaint(ctx), fishing.fishId);
    },
  };
}
