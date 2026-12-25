import { BIRDS } from '../logic/birds';
import { MINUTES_PER_SECOND } from '../logic/clock';
import { MAX_DT } from '../logic/fishing';
import { carryOut, face, moveTo, sleepTogether, type Tell } from './act';
import type { Command } from './commands';
import { stepFoes, stockFoes } from './foes';
import { stepWildBirds, stockWildBirds } from './wildBirds';
import { clearSeats } from './seats';
import { slide } from './space';
import { DOORSTEP, maxHearts, type Player, type PlayerId, type World, type WorldEvent } from './state';

/** Walking speed, in pixels per second. */
export const WALK = 64;

export interface Order {
  player: PlayerId;
  command: Command;
}

export function speedOf(player: Player): number {
  return WALK * (player.riding && player.companion ? BIRDS[player.companion].speed : 1);
}

/** Walks a player on. In a shared farm each phone does this for its own player and reports where they got to. */
export function stepPlayer(world: World, player: Player, dt: number): void {
  player.swing = Math.max(0, player.swing - dt);
  player.settle = Math.max(0, player.settle - dt);
  player.safe = Math.max(0, player.safe - dt);
  if (player.push.t > 0) {
    player.push.t -= dt;
    slide(world, player.map, player, player.push.x * dt, player.push.y * dt);
  }
  const { x, y } = player.steer;
  player.moving = false;
  if (player.busy || (x === 0 && y === 0)) return;
  player.seat = null;
  player.settle = 0;
  if (player.swing === 0) face(player, x, y);
  // Swinging slows you down, but does not root you to the spot.
  const step = speedOf(player) * dt * (player.swing > 0 ? 0.35 : 1);
  // Small steps, so the fastest birds cannot skip over a corner.
  const parts = Math.ceil(step / 4);
  for (let i = 0; i < parts; i++) {
    if (slide(world, player.map, player, (x * step) / parts, (y * step) / parts)) player.moving = true;
  }
}

/**
 * Moves the world on by `dt` seconds after carrying out everyone's orders, changing it in place.
 * Nothing in here knows about screens, storage or whose device it runs on, so it can run on a phone
 * for one player or on a host for several. A host that is told where its players are says so with
 * `reported`, and then only their timers run here.
 */
export function step(world: World, orders: readonly Order[], dt: number, reported = false): WorldEvent[] {
  const events: WorldEvent[] = [];
  const tellFor = (player: Player): Tell => (event) => void events.push({ ...event, player: player.id } as WorldEvent);

  for (const { player: id, command } of orders) {
    const player = world.players[id];
    if (player) carryOut(world, player, command, tellFor);
  }
  sleepTogether(world, tellFor);
  clearSeats(world);

  const seconds = Math.min(dt, MAX_DT);
  const before = Math.floor(world.clock);
  world.clock += seconds * MINUTES_PER_SECOND;
  for (const player of Object.values(world.players)) {
    if (!reported) stepPlayer(world, player, seconds);
    else {
      player.swing = Math.max(0, player.swing - seconds);
      player.settle = Math.max(0, player.settle - seconds);
      player.safe = Math.max(0, player.safe - seconds);
    }
  }
  stepFoes(world, seconds, (player, foe, damage) => {
    const tell = tellFor(player);
    player.seat = null;
    const d = Math.hypot(player.x - foe.x, player.y - foe.y) || 1;
    player.push = { x: ((player.x - foe.x) / d) * 130, y: ((player.y - foe.y) / d) * 130, t: 0.16 };
    if (player.riding) {
      player.riding = false;
      tell({ type: 'riding', on: false });
    }
    player.hearts = Math.max(0, player.hearts - damage);
    tell({ type: 'hurt', x: player.push.x, y: player.push.y });
    if (player.hearts > 0) return;
    // Nothing is lost: a nap at home and a full set of hearts.
    player.hearts = maxHearts(player);
    player.safe = 3;
    moveTo(player, 'valley', DOORSTEP.x, DOORSTEP.y, 'down', tell);
    tell({ type: 'fainted' });
  });
  stepWildBirds(world, seconds);

  // Slow work once a game minute.
  if (Math.floor(world.clock) !== before) {
    stockFoes(world);
    stockWildBirds(world);
    for (const [id, node] of Object.entries(world.nodes)) if (node.back > 0 && node.back <= world.clock) delete world.nodes[id];
  }
  return events;
}

/** Fills an empty valley with grumps and birds before anyone looks. */
export function stockUp(world: World): void {
  for (let i = 0; i < 400; i++) {
    stockFoes(world);
    stockWildBirds(world);
  }
}
