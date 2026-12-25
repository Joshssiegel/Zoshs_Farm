import { FURNITURE, type FurnitureId } from '../logic/items';
import { bedAt, TILE, type MapId } from './map';
import { mapOf } from './space';
import { center, type Player, type World } from './state';

/**
 * Sitting down. Someone sitting has not moved: they still stand on the tile they sat down from, and
 * only screens draw them on the seat. So getting up can never leave anyone stuck inside a sofa.
 */
export interface Seat {
  kind: 'bench' | 'sofa' | 'chair';
  /** Its left tile. Seats are one tile deep, and all of them face down the screen. */
  x: number;
  y: number;
  /** How many fit, side by side. */
  places: number;
}

const isSeat = (item: FurnitureId): item is 'sofa' | 'chair' => item === 'sofa' || item === 'chair';

export function seatsOn(world: World, map: MapId): Seat[] {
  return [
    ...mapOf(world, map).props.flatMap((p): Seat[] => (p.kind === 'bench' ? [{ kind: p.kind, x: p.x, y: p.y, places: p.w }] : [])),
    ...world.home.placed.flatMap((p): Seat[] => (p.map === map && isSeat(p.item) ? [{ kind: p.item, x: p.x, y: p.y, places: FURNITURE[p.item].w }] : [])),
  ];
}

/** What the player is sitting on, or null if they are not, or it has gone. */
export function seatOf(world: World, player: Player): Seat | null {
  const { seat } = player;
  return (seat && seatsOn(world, player.map).find((s) => s.x === seat.x && s.y === seat.y && seat.place < s.places)) ?? null;
}

export function shareSeat(a: Player, b: Player): boolean {
  return a !== b && a.map === b.map && a.seat !== null && b.seat !== null && a.seat.x === b.seat.x && a.seat.y === b.seat.y;
}

export function seatmate(world: World, player: Player): Player | null {
  return Object.values(world.players).find((p) => shareSeat(p, player)) ?? null;
}

/** The free place nearest to the player, or null if the seat is full. */
export function freePlace(world: World, player: Player, seat: Seat): number | null {
  const taken = Object.values(world.players).flatMap((p) => (p !== player && p.map === player.map && p.seat?.x === seat.x && p.seat.y === seat.y ? [p.seat.place] : []));
  const far = (place: number) => Math.abs(center(seat.x + place) - player.x);
  const free = Array.from({ length: seat.places }, (_, i) => i).filter((i) => !taken.includes(i));
  return free.sort((a, b) => far(a) - far(b))[0] ?? null;
}

/** Gets everyone up whose seat has been carried off. */
export function clearSeats(world: World): void {
  for (const p of Object.values(world.players)) if (p.seat && !seatOf(world, p)) p.seat = null;
}

/** Where the player is to be seen, in pixels: on their seat, in the bed, or else where they stand. */
export function seenAt(world: World, player: Player): { x: number; y: number } {
  if (player.abed && player.map === 'house') {
    // They budge up away from the wall, in an order every screen agrees on.
    const abed = Object.values(world.players).filter((p) => p.abed && p.map === 'house').map((p) => p.id).sort();
    const bed = bedAt(world.home.tier);
    return { x: center(bed.x) + (abed.length > 1 ? 2 - abed.indexOf(player.id) * 8 : 0), y: (bed.y + 2) * TILE - 4 };
  }
  const seat = seatOf(world, player);
  if (!seat) return { x: player.x, y: player.y };
  return { x: center(seat.x + player.seat!.place), y: (seat.y + 1) * TILE - 1 };
}
