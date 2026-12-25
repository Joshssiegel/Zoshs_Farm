import type { Command } from '../world/commands';
import { step, stockUp, type Order } from '../world/sim';
import type { Player, PlayerId, World, WorldEvent } from '../world/state';

/**
 * The only way the screen touches the world: read it, send commands, and collect what happened.
 * The local one below runs the simulation right here. The one in `online.ts` sends the commands to
 * a host that runs the same simulation for everyone in a shared farm.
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
  stockUp(world);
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
