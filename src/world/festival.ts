import { isNight, nextTime } from '../logic/clock';
import { FESTIVAL_MINUTES, festivalTime } from '../logic/lanterns';
import { WAKING, type TellTo } from './act';
import { maxHearts, type Player, type World } from './state';

/** Game minutes between one person's wish lanterns: a couple of seconds, to light the next. */
const WISH_PAUSE = 4;

/**
 * Evening comes, for everyone, and the lanterns go up. Everybody who finishes the quest gets this,
 * so on a shared farm it can happen again. One that is still going simply goes on for longer.
 */
export function holdFestival(world: World, tellTo: TellTo): void {
  const before = world.clock;
  world.festival = true;
  world.clock = festivalTime(before);
  const going = world.lanterns && world.lanterns.until > world.clock ? world.lanterns.from : world.clock;
  world.lanterns = { from: going, until: world.clock + FESTIVAL_MINUTES };
  // Whoever is in bed wakes if the time they wanted has come and gone. The rest may sleep on.
  for (const player of Object.values(world.players)) {
    if (!player.abed || nextTime(before, WAKING[player.abed]) > world.clock) continue;
    player.abed = null;
    player.hearts = maxHearts(player);
    tellTo(player)({ type: 'slept' });
  }
}

/** Once there has been a festival, wish lanterns can be let go on any night. */
export const canWish = (world: World): boolean => world.festival && isNight(world.clock);

/** Lets a wish lantern go. */
export function wish(world: World, player: Player, tellTo: TellTo): void {
  if (world.clock - (player.wished ?? -WISH_PAUSE) < WISH_PAUSE) return;
  player.wished = world.clock;
  tellTo(player)({ type: 'wish', x: Math.round(player.x), y: Math.round(player.y), at: world.clock });
}
