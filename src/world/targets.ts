import type { NpcId } from '../logic/townsfolk';
import { canWish } from './festival';
import { bedAt, houseFootprint, nodeAt, T, terrainAt, TILE } from './map';
import { freePlace, seatmate, seatsOn } from './seats';
import { mapOf, nodeGrown, placedRect } from './space';
import type { Player, Target, World } from './state';

/** How far the player can reach, in pixels, from a point just in front of them. */
const REACH = 15;
export const FOE_REACH = 30;
/** A bop sends a grump out of reach. It stays what the player is aiming at until it is this far off. */
const FOE_CLOSE = 48;

export function facing(player: Player): { x: number; y: number } {
  return { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }[player.dir];
}

/** Distance from a point to a block of tiles, 0 inside it. */
function gap(px: number, py: number, x: number, y: number, w: number, h: number): number {
  const dx = Math.max(x * TILE - px, 0, px - (x + w) * TILE);
  const dy = Math.max(y * TILE - py, 0, py - (y + h) * TILE);
  return Math.hypot(dx, dy);
}

/** What the player would act on now. The same answer drives the button's label and the act itself. */
export function targetFor(world: World, player: Player): Target | null {
  const map = mapOf(world, player.map);
  const ahead = facing(player);
  const px = player.x + ahead.x * 10;
  const py = player.y - 4 + ahead.y * 10;
  let best: Target | null = null;
  let nearest = Infinity;
  const consider = (target: Target, distance: number, reach = REACH) => {
    if (distance <= reach && distance < nearest) {
      nearest = distance;
      best = target;
    }
  };

  const considerFoes = () => {
    for (const foe of world.foes) {
      const distance = Math.hypot(foe.x - player.x, foe.y - player.y);
      // A grump in reach comes before anything else.
      if (distance <= (foe.by.includes(player.id) ? FOE_CLOSE : FOE_REACH)) consider({ type: 'foe', id: foe.id }, distance / 100 - 1, 0);
    }
  };

  // From a seat there is only whoever shares it, and getting up. And grumps.
  if (player.seat) {
    if (player.map === 'valley') considerFoes();
    const mate = seatmate(world, player);
    return best ?? (mate ? { type: 'player', id: mate.id } : { type: 'stand' });
  }
  // Friends come after anything else in reach, so nobody gets in the way of the work.
  for (const p of Object.values(world.players)) {
    if (p !== player && p.map === player.map) consider({ type: 'player', id: p.id }, 12 + Math.hypot(p.x - px, p.y - 4 - py) / 2, 24);
  }
  if (player.map === 'house') {
    const bed = bedAt(world.home.tier);
    consider({ type: 'bed' }, gap(px, py, bed.x, bed.y, 1, 2), 10);
    consider({ type: 'leave' }, gap(px, py, map.door.x, map.door.y, 1, 1), 10);
  } else {
    considerFoes();
    for (const npc of map.npcs) consider({ type: 'npc', id: npc.id as NpcId }, Math.max(0, gap(px, py, npc.x, npc.y, 1, 1) - 4), 14);
    for (const bird of world.wild) {
      const distance = Math.hypot(bird.x - px, bird.y - py);
      if (!bird.meeting) consider({ type: 'bird', id: bird.id, kind: bird.kind }, Math.max(0, distance - 12), 14);
    }
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    for (let y = ty - 1; y <= ty + 1; y++) {
      for (let x = tx - 1; x <= tx + 1; x++) {
        const node = nodeAt(map, x, y);
        if (node && nodeGrown(world, node.id)) consider({ type: 'node', id: node.id }, gap(px, py, x, y, 1, 1), 9);
        if (terrainAt(map, x, y) === T.water) consider({ type: 'water' }, 2 + gap(px, py, x, y, 1, 1), 9);
      }
    }
    for (const prop of map.props) {
      if (prop.kind !== 'workbench' && prop.kind !== 'sign' && (prop.kind !== 'mailbox' || player.mail === null)) continue;
      const target: Target = prop.kind === 'sign' ? { type: 'sign', text: prop.text ?? '' } : { type: prop.kind === 'mailbox' ? 'mailbox' : 'bench' };
      consider(target, gap(px, py, prop.x, prop.y, prop.w, prop.h), 10);
    }
    // After the work, and after a friend you turn to, but before one who just stands beside you.
    const tree = canWish(world) ? map.props.find((prop) => prop.kind === 'bigtree') : undefined;
    if (tree) consider({ type: 'wish' }, 16 + gap(px, py, tree.x, tree.y, tree.w, tree.h) / 4, 20);
    // The house's front door. The tent is one big door.
    const house = houseFootprint(world.home.tier);
    if (world.home.tier === 0) consider({ type: 'bed' }, gap(px, py, house.x, house.y, house.w, house.h), 8);
    else consider({ type: 'enter' }, gap(px, py, map.door.x, map.door.y - 1, 1, 1), 9);
  }
  for (const p of world.home.placed) {
    if (p.map !== player.map || p.item !== 'stove') continue;
    const r = placedRect(p);
    consider({ type: 'stove' }, gap(px, py, r.x, r.y, r.w, r.h), 10);
  }
  for (const seat of seatsOn(world, player.map)) {
    if (freePlace(world, player, seat) !== null) consider({ type: 'seat', x: seat.x, y: seat.y }, gap(px, py, seat.x, seat.y, seat.places, 1), 10);
  }
  return best;
}
