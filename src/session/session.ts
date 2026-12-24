import type { Command } from '../world/commands';
import { stockFoes } from '../world/foes';
import { step, type Order } from '../world/sim';
import type { Player, PlayerId, World, WorldEvent } from '../world/state';
import { stockWildBirds } from '../world/wildBirds';

/**
 * The only way the screen touches the world: read it, send commands, and collect what happened.
 * Playing together would be a second implementation of this, sending `Command`s to a host that runs
 * the same `step` and taking `world` and events from its replies. Nothing that uses a session would
 * need to change.
 */
export interface Session {
  readonly me: PlayerId;
  /** The latest known world. Read only: change it by sending commands. */
  readonly world: World;
  send(command: Command): void;
  /** Moves time on, and returns what happened to anyone since the last call. */
  tick(dt: number): WorldEvent[];
}

/** One player, one device: the simulation runs right here. */
export function createLocalSession(world: World, me: PlayerId): Session {
  // Fill the woods before anyone looks.
  for (let i = 0; i < 400; i++) {
    stockFoes(world);
    stockWildBirds(world);
  }
  let orders: Order[] = [];
  return {
    me,
    world,
    send(command) {
      orders.push({ player: me, command });
    },
    tick(dt) {
      const now = orders;
      orders = [];
      return step(world, now, dt);
    },
  };
}

export function myself(session: Session): Player {
  return session.world.players[session.me]!;
}
