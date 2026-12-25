import { isNight, MINUTES_PER_SECOND, nextTime } from '../logic/clock';
import { FESTIVAL_MINUTES, festivalTime, LANTERN_SECONDS } from '../logic/lanterns';
import { WAKING, type TellTo } from './act';
import { maxHearts, type Player, type World } from './state';

/** Game minutes between one person's wish lanterns: a couple of seconds, to light the next. */
const WISH_PAUSE = 4;

/** Whether there are festival lanterns in the air. */
const lanternsUp = ({ lanterns, clock }: World): boolean => lanterns !== null && clock < lanterns.until + LANTERN_SECONDS * MINUTES_PER_SECOND;

/** What the clock will say once the lanterns are lit. It never moves while there are some in the air. */
export const lightingTime = (world: World): number => (lanternsUp(world) ? world.clock : festivalTime(world.clock));

/**
 * Evening comes, for everyone, and the lanterns go up. Everybody who finishes the quest gets this,
 * so on a shared farm it can happen again. One that is still going simply goes on for longer.
 */
export function holdFestival(world: World, player: Player, tellTo: TellTo): void {
  const before = world.clock;
  const from = lanternsUp(world) ? world.lanterns!.from : lightingTime(world);
  world.clock = lightingTime(world);
  world.festival = true;
  world.lanterns = { from, until: world.clock + FESTIVAL_MINUTES };
  tellTo(player)({ type: 'lanternsLit' });
  // Whoever is in bed wakes if the time they wanted has come and gone. The rest may sleep on.
  for (const player of Object.values(world.players)) {
    if (!player.abed || nextTime(before, WAKING[player.abed]) > world.clock) continue;
    player.abed = null;
    player.hearts = maxHearts(player);
    tellTo(player)({ type: 'slept' });
  }
}

/** The festival was held before there were lanterns to see. Mayor Maple offers to light them, once. */
export const lanternsOwed = (world: World): boolean => world.festival && world.lanterns === null;

/** Once there has been a festival, wish lanterns can be let go on any night. */
export const canWish = (world: World): boolean => world.festival && isNight(world.clock);

/** Lets a wish lantern go. */
export function wish(world: World, player: Player, tellTo: TellTo): void {
  if (world.clock - (player.wished ?? -WISH_PAUSE) < WISH_PAUSE) return;
  player.wished = world.clock;
  tellTo(player)({ type: 'wish', x: Math.round(player.x), y: Math.round(player.y), at: world.clock });
}
