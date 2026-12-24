import { BIRDS, pickBird } from '../logic/birds';
import { isNight } from '../logic/clock';
import { roll } from '../logic/random';
import { farFromAll } from './foes';
import { biomeAt, inRect, T, terrainAt, VALLEY_H, VALLEY_W, YARD } from './map';
import { fits, mapOf, slide } from './space';
import { center, type World } from './state';

const WANTED = 14;
const HOP_SPEED = 26;

/** Birds hop about, peck, and move on after a few minutes. They are never in a hurry. */
export function stepWildBirds(world: World, dt: number): void {
  for (const bird of world.wild) {
    if (bird.meeting) {
      if (!world.players[bird.meeting]) bird.meeting = null;
      continue;
    }
    bird.stay -= dt;
    bird.rest -= dt;
    if (bird.rest > 0) continue;
    const dx = bird.toX - bird.x;
    const dy = bird.toY - bird.y;
    const distance = Math.hypot(dx, dy);
    const step = HOP_SPEED * dt;
    if (distance <= step || !slide(world, 'valley', bird, (dx / distance) * step, (dy / distance) * step)) {
      bird.rest = 1.5 + roll(world) * 4;
      bird.toX = bird.x + (roll(world) - 0.5) * 60;
      bird.toY = bird.y + (roll(world) - 0.5) * 40;
    } else if (Math.abs(dx) > 1) bird.facing = dx < 0 ? -1 : 1;
  }
}

/** Birds past their stay leave once nobody is watching, and new ones turn up. */
export function stockWildBirds(world: World): void {
  const night = isNight(world.clock);
  world.wild = world.wild.filter((b) => {
    const { active } = BIRDS[b.kind];
    const late = b.stay <= 0 || (active !== 'any' && (active === 'night') !== night);
    return b.meeting || !late || !farFromAll(world, b.x, b.y, 14);
  });
  if (world.wild.length >= WANTED) return;
  const x = 3 + Math.floor(roll(world) * (VALLEY_W - 6));
  const y = 3 + Math.floor(roll(world) * (VALLEY_H - 6));
  const kind = pickBird(roll(world), biomeAt(x, y), night);
  const ground = terrainAt(mapOf(world, 'valley'), x, y);
  if (!kind || ground === T.plank || inRect(YARD, x, y)) return;
  const [px, py] = [center(x), center(y)];
  if (!fits(world, 'valley', px, py) || !farFromAll(world, px, py, 11)) return;
  if (world.wild.some((b) => Math.hypot(b.x - px, b.y - py) < 90)) return;
  world.wild.push({
    id: world.nextId++, kind: kind.id, x: px, y: py, toX: px, toY: py, facing: roll(world) < 0.5 ? -1 : 1,
    rest: roll(world) * 3, stay: 150 + roll(world) * 200, meeting: null,
  });
}
