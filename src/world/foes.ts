import { isNight } from '../logic/clock';
import { TOOL_POWER } from '../logic/crafting';
import type { Bag } from '../logic/items';
import type { FoeId } from '../logic/quests';
import { roll } from '../logic/random';
import { gain, gainXp, type TellTo } from './act';
import { biomeAt, GLADE, T, terrainAt, TILE } from './map';
import { fits, mapOf, slide } from './space';
import { center, type Foe, type Player, type World } from './state';
import { facing, FOE_REACH } from './targets';

/** Grumps: not wicked, only cross. Bop one until it cheers up and it leaves something behind. */
interface FoeDef {
  hp: number;
  speed: number;
  lunge: number;
  damage: number;
  xp: number;
  /** Distance from its middle that counts as touching. */
  size: number;
  windup: number;
  drops(random: () => number): Bag;
}

export const FOES: Readonly<Record<FoeId, FoeDef>> = {
  grumpkin: { hp: 6, speed: 24, lunge: 95, damage: 1, xp: 4, size: 12, windup: 0.6, drops: (r) => (r() < 0.3 ? { fluff: 1, berry: 2 } : { fluff: 1 }) },
  gloomcap: { hp: 9, speed: 28, lunge: 110, damage: 1, xp: 6, size: 12, windup: 0.5, drops: (r) => (r() < 0.5 ? { fluff: 2 } : { fluff: 1, berry: 1 }) },
  frostling: { hp: 12, speed: 30, lunge: 120, damage: 1, xp: 8, size: 12, windup: 0.5, drops: (r) => (r() < 0.45 ? { fluff: 1, crystal: 1 } : { fluff: 2 }) },
  bigGrump: { hp: 66, speed: 20, lunge: 130, damage: 2, xp: 60, size: 22, windup: 0.8, drops: () => ({ ember: 1, fluff: 4 }) },
};

const NOTICE = 62;
const POUNCE = 34;
/** How far one will follow before giving up. */
const LEASH = 11 * TILE;
const SAFE_SECONDS = 1.2;
const GRUMP_REST_MINUTES = 1440;

export function makeFoe(world: World, kind: FoeId, x: number, y: number): Foe {
  return { id: world.nextId++, kind, x, y, homeX: x, homeY: y, hp: FOES[kind].hp, mode: 'wander', t: 0, vx: 0, vy: 0, hurt: 0, by: [] };
}

/** Every grump within reach and not behind the player takes a bop. */
export function hitFoes(world: World, player: Player, tellTo: TellTo): void {
  if (player.map !== 'valley') return;
  const tell = tellTo(player);
  const ahead = facing(player);
  for (const foe of [...world.foes]) {
    const dx = foe.x - player.x;
    const dy = foe.y - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    const def = FOES[foe.kind];
    if (distance > FOE_REACH + (foe.kind === 'bigGrump' ? 8 : 0) || (distance > 12 && (dx * ahead.x + dy * ahead.y) / distance < 0.2)) continue;
    foe.hp -= TOOL_POWER[player.tools]!;
    foe.hurt = 0.25;
    if (!foe.by.includes(player.id)) foe.by.push(player.id);
    tell({ type: 'bop', foe: foe.id, x: foe.x, y: foe.y });
    if (foe.hp > 0) {
      const shove = foe.kind === 'bigGrump' ? 3 : 12;
      slide(world, 'valley', foe, (dx / distance) * shove, (dy / distance) * shove);
      // A bop interrupts small ones. The Big Grump shrugs it off.
      if (foe.kind !== 'bigGrump') Object.assign(foe, { mode: 'rest', t: 0.45, vx: 0, vy: 0 });
      continue;
    }
    world.foes = world.foes.filter((f) => f !== foe);
    if (foe.kind === 'bigGrump') world.grumpBack = world.clock + GRUMP_REST_MINUTES;
    tell({ type: 'cheered', kind: foe.kind, x: foe.x, y: foe.y });
    for (const id of foe.by) {
      const helper = world.players[id];
      if (!helper) continue;
      helper.shooed[foe.kind] = (helper.shooed[foe.kind] ?? 0) + 1;
      gain(helper, def.drops(() => roll(world)), tellTo(helper));
      gainXp(helper, def.xp, tellTo(helper));
    }
  }
}

function quarry(world: World, foe: Foe): Player | null {
  let nearest: Player | null = null;
  let distance = foe.kind === 'bigGrump' ? NOTICE * 1.4 : NOTICE;
  for (const p of Object.values(world.players)) {
    if (p.map !== 'valley' || p.busy || p.hearts <= 0) continue;
    const d = Math.hypot(p.x - foe.x, p.y - foe.y);
    if (d < distance) [nearest, distance] = [p, d];
  }
  return nearest;
}

export function stepFoes(world: World, dt: number, hurt: (player: Player, foe: Foe, damage: number) => void): void {
  for (const foe of world.foes) {
    const def = FOES[foe.kind];
    foe.t -= dt;
    foe.hurt = Math.max(0, foe.hurt - dt);
    const target = quarry(world, foe);
    const strayed = Math.hypot(foe.x - foe.homeX, foe.y - foe.homeY) > LEASH;
    const to = (x: number, y: number, speed: number) => {
      const d = Math.hypot(x - foe.x, y - foe.y) || 1;
      foe.vx = ((x - foe.x) / d) * speed;
      foe.vy = ((y - foe.y) / d) * speed;
    };
    const begin = (mode: Foe['mode'], seconds: number) => Object.assign(foe, { mode, t: seconds });

    if (foe.mode === 'windup') {
      foe.vx = foe.vy = 0;
      if (foe.t <= 0) {
        if (target) to(target.x, target.y, def.lunge);
        begin('lunge', 0.35);
      }
    } else if (foe.mode === 'lunge') {
      if (foe.t <= 0) begin('rest', 0.9);
    } else if (foe.mode === 'rest') {
      foe.vx = foe.vy = 0;
      if (foe.t <= 0) begin('wander', 0);
    } else if (target && !strayed) {
      foe.mode = 'chase';
      to(target.x, target.y, def.speed);
      if (Math.hypot(target.x - foe.x, target.y - foe.y) < POUNCE + (def.size - 12)) begin('windup', def.windup);
    } else if (foe.t <= 0 || foe.mode === 'chase') {
      // Pottering about near home, with pauses.
      begin('wander', 0.8 + roll(world) * 1.6);
      if (strayed) to(foe.homeX, foe.homeY, def.speed);
      else if (roll(world) < 0.45) foe.vx = foe.vy = 0;
      else to(foe.homeX + (roll(world) - 0.5) * 90, foe.homeY + (roll(world) - 0.5) * 90, def.speed * 0.6);
    }
    if (foe.vx !== 0 || foe.vy !== 0) slide(world, 'valley', foe, foe.vx * dt, foe.vy * dt);

    if (foe.mode !== 'lunge') continue;
    for (const p of Object.values(world.players)) {
      if (p.map === 'valley' && !p.busy && p.safe <= 0 && Math.hypot(p.x - foe.x, p.y - foe.y) < def.size) {
        p.safe = SAFE_SECONDS;
        hurt(p, foe, def.damage);
      }
    }
  }
}

/** Keeps the woods and the snow stocked, out of sight of anyone. */
export function stockFoes(world: World): void {
  const night = isNight(world.clock);
  const count = (kind: FoeId) => world.foes.filter((f) => f.kind === kind).length;
  if (!night) world.foes = world.foes.filter((f) => f.kind !== 'gloomcap' || f.mode === 'chase' || f.hurt > 0);
  const kinds: [FoeId, number][] = [['grumpkin', 7], ['frostling', 6], ['gloomcap', night ? 5 : 0]];
  for (const [kind, wanted] of kinds) {
    if (count(kind) >= wanted) continue;
    const x = 3 + Math.floor(roll(world) * 94);
    const y = 3 + Math.floor(roll(world) * 80);
    const biome = biomeAt(x, y);
    const home = kind === 'frostling' ? biome === 'frost' : kind === 'gloomcap' ? biome === 'forest' || biome === 'meadow' : biome === 'forest';
    // Never on a road or near the farm, so there is always a peaceful way through.
    const ground = terrainAt(mapOf(world, 'valley'), x, y);
    const farm = x < 34 && y > 32 && y < 64;
    const wild = ground !== T.path && ground !== T.plank && ground !== T.cobble;
    if (home && wild && !farm && spotFree(world, center(x), center(y))) world.foes.push(makeFoe(world, kind, center(x), center(y)));
  }
  if (count('bigGrump') === 0 && world.clock >= world.grumpBack && farFromAll(world, center(GLADE.x), center(GLADE.y), 7)) {
    world.foes.push(makeFoe(world, 'bigGrump', center(GLADE.x), center(GLADE.y)));
  }
}

export function farFromAll(world: World, x: number, y: number, tiles: number): boolean {
  return Object.values(world.players).every((p) => p.map !== 'valley' || Math.hypot(p.x - x, p.y - y) > tiles * TILE);
}

function spotFree(world: World, x: number, y: number): boolean {
  return fits(world, 'valley', x, y) && farFromAll(world, x, y, 12) && world.foes.every((f) => Math.hypot(f.x - x, f.y - y) > 40);
}
