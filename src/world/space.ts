import { FURNITURE } from '../logic/items';
import { getMap, houseFootprint, inRect, nodeAt, TILE, type GameMap, type MapId, type Rect } from './map';
import type { Placed, World } from './state';

/** What is where: the questions movement, building and targeting all ask. */

export function mapOf(world: World, id: MapId): GameMap {
  return getMap(id, world.home.tier);
}

export function nodeGrown(world: World, id: string): boolean {
  const touched = world.nodes[id];
  return !touched || touched.back <= world.clock;
}

export function placedRect(p: Placed): Rect {
  const def = FURNITURE[p.item];
  return { x: p.x, y: p.y, w: def.w, h: def.h };
}

export function placedAt(world: World, map: MapId, x: number, y: number): Placed | undefined {
  // The last one put down is on top, and rugs lie under everything.
  const here = world.home.placed.filter((p) => p.map === map && inRect(placedRect(p), x, y));
  return here.findLast((p) => FURNITURE[p.item].solid) ?? here.at(-1);
}

export function blocked(world: World, mapId: MapId, x: number, y: number): boolean {
  const map = mapOf(world, mapId);
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return true;
  if (map.solid[y * map.w + x]) return true;
  if (mapId === 'valley') {
    if (inRect(houseFootprint(world.home.tier), x, y)) return true;
    const node = nodeAt(map, x, y);
    if (node && nodeGrown(world, node.id)) return true;
  }
  return world.home.placed.some((p) => p.map === mapId && FURNITURE[p.item].solid && inRect(placedRect(p), x, y));
}

/** Half the width of a body's feet, and how far up from the feet it is solid. */
export const HALF_W = 5;
export const FEET_H = 6;

export function fits(world: World, map: MapId, x: number, y: number): boolean {
  const left = Math.floor((x - HALF_W) / TILE);
  const right = Math.floor((x + HALF_W - 0.01) / TILE);
  const top = Math.floor((y - FEET_H) / TILE);
  const bottom = Math.floor((y - 0.01) / TILE);
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) if (blocked(world, map, tx, ty)) return false;
  }
  return true;
}

/** Moves a body, sliding along walls and round corners. Returns whether it got anywhere. */
export function slide(world: World, map: MapId, body: { x: number; y: number }, dx: number, dy: number): boolean {
  const { x: fromX, y: fromY } = body;
  // Already stuck (furniture put down on top of someone, say): let them walk out.
  const stuck = !fits(world, map, body.x, body.y);
  const free = (x: number, y: number) => fits(world, map, x, y) || (stuck && !offLimits(world, map, x, y));
  if (dx !== 0) {
    if (free(body.x + dx, body.y)) body.x += dx;
    else if (dy === 0) nudge(body, 'y', Math.abs(dx), (offset) => free(body.x + dx, body.y + offset) && free(body.x, body.y + Math.sign(offset)));
  }
  if (dy !== 0) {
    if (free(body.x, body.y + dy)) body.y += dy;
    else if (dx === 0) nudge(body, 'x', Math.abs(dy), (offset) => free(body.x + offset, body.y + dy) && free(body.x + Math.sign(offset), body.y));
  }
  return body.x !== fromX || body.y !== fromY;
}

/** Off the map, or in water: never allowed, even to escape from being stuck. */
function offLimits(world: World, mapId: MapId, x: number, y: number): boolean {
  const map = mapOf(world, mapId);
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  return tx < 0 || ty < 0 || tx >= map.w || ty >= map.h || map.solid[ty * map.w + tx] === 1;
}

/** Clipping a corner by a few pixels: shuffle sideways towards the gap. */
function nudge(body: { x: number; y: number }, axis: 'x' | 'y', by: number, open: (offset: number) => boolean): void {
  for (const side of [-1, 1]) {
    for (let reach = 1; reach <= 7; reach++) {
      if (!open(side * reach)) continue;
      body[axis] += side * Math.min(by, reach);
      return;
    }
  }
}
