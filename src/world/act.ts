import { befriendChance, BIRDS, BIRD_XP, tasteFor } from '../logic/birds';
import { EVENING, MORNING, nextTime } from '../logic/clock';
import { HOME_TIERS, RECIPES, TOOL_COSTS, TOOL_POWER, type Cost } from '../logic/crafting';
import { FISH } from '../logic/fish';
import { addTo, countOf, FURNITURE, hasAll, heartsFrom, itemInfo, takeAll, type Bag, type FurnitureId, type ItemId } from '../logic/items';
import { catchResult, levelFor } from '../logic/progress';
import { QUESTS, questReady, type QuestView } from '../logic/quests';
import { roll } from '../logic/random';
import { buyPrice, NPCS } from '../logic/townsfolk';
import type { Command } from './commands';
import { holdFestival, lanternsOwed, wish } from './festival';
import { hitFoes } from './foes';
import { WELCOME } from './mail';
import { houseFootprint, inRect, TILE, type NodeKind } from './map';
import { freePlace, seatsOn, shareSeat } from './seats';
import { blocked, fits, mapOf, placedAt } from './space';
import { center, cleanLine, cleanName, DOORSTEP, maxHearts, type Player, type PlayerId, type Target, type World, type WorldEvent } from './state';
import { targetFor } from './targets';

type WithoutPlayer<E> = E extends unknown ? Omit<E, 'player'> : never;
/** Reports something that happened to, or because of, the player. */
export type Tell = (event: WithoutPlayer<WorldEvent>) => void;

/** For telling someone other than the player who acted. */
export type TellTo = (player: Player) => Tell;

export const SWING_SECONDS = 0.32;
/** A second tap this soon after sitting down is a double tap, not a wish to get up. */
export const SETTLE_SECONDS = 0.4;
/** How close friends must be for a hug or a present, in pixels. */
const ARMS_LENGTH = 64;
export const MAX_SAY = 60;
/** When people get up, by what they went to bed for. */
export const WAKING = { morning: MORNING + 30, evening: EVENING + 60 } as const;

/** Game minutes until things grow back. */
const REGROW: Record<NodeKind, number> = { tree: 900, pine: 900, frostpine: 900, rock: 1100, bush: 700, crystal: 1400 };
/** How much hitting each takes. Bushes are picked in one go. */
export const NODE_HP: Record<NodeKind, number> = { tree: 6, pine: 6, frostpine: 6, rock: 8, bush: 1, crystal: 12 };

export function questView(world: World, player: Player): QuestView {
  return { bag: player.bag, homeTier: world.home.tier, shooed: player.shooed, birds: player.birds };
}

export function gainXp(player: Player, xp: number, tell: Tell): void {
  const before = levelFor(player.xp);
  const room = maxHearts(player);
  player.xp += xp;
  const level = levelFor(player.xp);
  if (level > before) {
    // A new heart arrives full.
    player.hearts += maxHearts(player) - room;
    tell({ type: 'levelUp', level });
  }
}

export function gain(player: Player, items: Bag, tell: Tell): void {
  for (const [item, count] of Object.entries(items) as [ItemId, number][]) {
    addTo(player.bag, item, count);
    tell({ type: 'gain', item, count });
  }
}

function earn(player: Player, amount: number, tell: Tell): void {
  player.coins += amount;
  if (amount !== 0) tell({ type: 'coins', amount });
}

/** Takes the cost if the player can afford all of it. */
function pay(player: Player, cost: Cost, tell: Tell): boolean {
  if (player.coins < cost.coins || !hasAll(player.bag, cost.items)) {
    tell({ type: 'denied', reason: 'Not enough materials yet.' });
    return false;
  }
  takeAll(player.bag, cost.items);
  earn(player, -cost.coins, tell);
  return true;
}

function harvest(world: World, id: string, player: Player, tell: Tell): void {
  const node = mapOf(world, 'valley').nodes.find((n) => n.id === id);
  if (!node) return;
  const old = world.nodes[id];
  const hits = (old && old.back === 0 ? old.hits : 0) + TOOL_POWER[player.tools]!;
  if (hits < NODE_HP[node.kind]) {
    // `back: 0` means still standing.
    world.nodes[id] = { hits, back: 0 };
    tell({ type: 'tap', node: id });
    return;
  }
  world.nodes[id] = { hits: 0, back: world.clock + REGROW[node.kind] };
  tell({ type: 'felled', node: id });
  const extra = roll(world) < 0.4 ? 1 : 0;
  const yields: Record<NodeKind, Bag> = {
    tree: { wood: 3 + extra }, pine: { wood: 3 + extra }, frostpine: { wood: 4 + extra },
    rock: { stone: 3 + extra }, bush: { berry: 2 + extra }, crystal: { crystal: 1 + extra },
  };
  gain(player, yields[node.kind], tell);
}

function swing(world: World, player: Player, tellTo: TellTo): void {
  player.swing = SWING_SECONDS;
  tellTo(player)({ type: 'swing' });
  hitFoes(world, player, tellTo);
}

export function moveTo(player: Player, map: Player['map'], x: number, y: number, dir: Player['dir'], tell: Tell): void {
  Object.assign(player, { map, x, y, dir });
  player.push.t = 0;
  player.seat = null;
  tell({ type: 'moved', map });
}

/** Turns to a grump or a tree about to be hit. Returns whether this will be a swing at all. */
export function squareUp(world: World, player: Player, target: Target | null): boolean {
  if (target?.type === 'foe') {
    const foe = world.foes.find((f) => f.id === target.id);
    if (foe) face(player, foe.x - player.x, foe.y - player.y);
  } else if (target?.type === 'node') {
    const [x, y] = target.id.split(',').map(Number) as [number, number];
    face(player, center(x) - player.x, center(y) - (player.y - 4));
  } else return target === null;
  return true;
}

function act(world: World, player: Player, tellTo: TellTo): void {
  const tell = tellTo(player);
  if (player.swing > 0 || (player.seat && player.settle > 0)) return;
  player.abed = null;
  const target = targetFor(world, player);
  const dismount = () => {
    if (!player.riding) return;
    player.riding = false;
    tell({ type: 'riding', on: false });
  };
  if (!target || target.type === 'foe') {
    dismount();
    player.seat = null;
    squareUp(world, player, target);
    swing(world, player, tellTo);
  } else if (target.type === 'node') {
    dismount();
    squareUp(world, player, target);
    player.swing = SWING_SECONDS;
    harvest(world, target.id, player, tell);
  } else if (target.type === 'enter') {
    dismount();
    const { door } = mapOf(world, 'house');
    moveTo(player, 'house', center(door.x), door.y * TILE - 2, 'up', tell);
  } else if (target.type === 'leave') {
    moveTo(player, 'valley', DOORSTEP.x, DOORSTEP.y, 'down', tell);
  } else if (target.type === 'wish') {
    wish(world, player, tellTo);
  } else if (target.type === 'seat') {
    const { x, y } = target;
    const place = freePlace(world, player, seatsOn(world, player.map).find((s) => s.x === x && s.y === y)!);
    if (place === null) return;
    dismount();
    player.seat = { x, y, place };
    player.settle = SETTLE_SECONDS;
  } else if (target.type === 'stand') {
    player.seat = null;
  } else {
    if (target.type === 'bird') {
      const bird = world.wild.find((b) => b.id === target.id)!;
      bird.meeting = player.id;
      bird.facing = bird.x < player.x ? 1 : -1;
    }
    if (target.type === 'water') dismount();
    tell({ type: 'open', target });
  }
}

export function face(player: Player, dx: number, dy: number): void {
  player.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
}

/** Why the furniture cannot go there, or null if it can. */
export function cannotPlace(world: World, player: Player, item: FurnitureId, x: number, y: number): string | null {
  const def = FURNITURE[item];
  if (countOf(player.bag, item) < 1) return 'You have none left.';
  const inside = player.map === 'house';
  if (def.where !== 'any' && (def.where === 'in') !== inside) return inside ? 'That belongs outside.' : 'That belongs indoors.';
  const map = mapOf(world, player.map);
  for (let ty = y; ty < y + def.h; ty++) {
    for (let tx = x; tx < x + def.w; tx++) {
      if (!inRect(map.yard, tx, ty)) return inside ? 'That does not fit there.' : 'Keep it inside your own plot.';
      if (blocked(world, player.map, tx, ty)) return 'Something is in the way.';
      const doorway = inside ? { x: map.door.x, y: map.door.y - 1 } : map.door;
      if (def.solid && tx === doorway.x && ty === doorway.y) return 'That would block the door.';
      const clash = world.home.placed.some((p) => p.map === player.map && !FURNITURE[p.item].solid && !def.solid && overlaps(p.item, p.x, p.y, tx, ty));
      if (clash) return 'Something is in the way.';
    }
  }
  if (def.solid) {
    const area = { x: x * TILE, y: y * TILE, w: def.w * TILE, h: def.h * TILE };
    const trapped = Object.values(world.players).some(
      (p) => p.map === player.map && p.x + 5 > area.x && p.x - 5 < area.x + area.w && p.y > area.y && p.y - 6 < area.y + area.h,
    );
    if (trapped) return 'Someone is standing there.';
  }
  return null;
}

const overlaps = (item: FurnitureId, x: number, y: number, tx: number, ty: number) =>
  inRect({ x, y, w: FURNITURE[item].w, h: FURNITURE[item].h }, tx, ty);

/** A friend close enough to touch. Seatmates always are, though they may have sat down from opposite ends. */
function friendNear(world: World, player: Player, id: PlayerId): Player | null {
  const friend = Object.hasOwn(world.players, id) ? world.players[id]! : null;
  if (!friend || friend === player || friend.map !== player.map) return null;
  return shareSeat(player, friend) || Math.hypot(friend.x - player.x, friend.y - player.y) <= ARMS_LENGTH ? friend : null;
}

export function steer(player: Player, x: number, y: number): void {
  const size = Math.hypot(x, y);
  const scale = size > 1 ? 1 / size : 1;
  player.steer = Number.isFinite(size) ? { x: x * scale, y: y * scale } : { x: 0, y: 0 };
  if (size > 0) player.abed = null;
}

/** Carries out one command. Anything not allowed is refused with `denied`, or quietly ignored if it makes no sense. */
export function carryOut(world: World, player: Player, command: Command, tellTo: TellTo): void {
  const tell = tellTo(player);
  switch (command.type) {
    case 'steer':
      steer(player, command.x, command.y);
      return;
    case 'act':
      if (!player.busy) act(world, player, tellTo);
      return;
    case 'stand':
      player.seat = null;
      return;
    case 'busy':
      player.busy = command.on;
      return;
    case 'ride':
      if (command.on && (!player.companion || player.map === 'house')) {
        tell({ type: 'denied', reason: player.companion ? 'No riding indoors!' : 'Befriend a bird first.' });
        return;
      }
      if (player.riding === command.on) return;
      player.riding = command.on;
      player.seat = null;
      tell({ type: 'riding', on: command.on });
      return;
    case 'companion':
      if (!player.birds[command.bird]) return;
      player.companion = command.bird;
      tell({ type: 'changed' });
      return;
    case 'nameBird': {
      if (!player.birds[command.bird]) return;
      const name = cleanName(command.name);
      if (name) player.birdNames[command.bird] = name;
      else delete player.birdNames[command.bird];
      tell({ type: 'changed' });
      return;
    }
    case 'eat': {
      const hearts = heartsFrom(command.item);
      if (hearts === 0 || countOf(player.bag, command.item) < 1) return;
      if (player.hearts >= maxHearts(player)) {
        tell({ type: 'denied', reason: 'You are full of beans already.' });
        return;
      }
      addTo(player.bag, command.item, -1);
      player.hearts = Math.min(maxHearts(player), player.hearts + hearts);
      tell({ type: 'healed', hearts });
      return;
    }
    case 'sleep': {
      const spot = targetFor(world, player);
      if (spot?.type !== 'bed') return;
      // Time only skips once everyone is in bed: see `sleepTogether`.
      player.abed = command.until;
      if (Object.keys(world.players).length > 1) tell({ type: 'abed', until: command.until });
      return;
    }
    case 'emote':
      tell({ type: 'emote', emote: command.emote });
      return;
    case 'say': {
      const text = cleanLine(command.text, MAX_SAY);
      if (text) tell({ type: 'said', text });
      return;
    }
    case 'hug': {
      const friend = friendNear(world, player, command.to);
      if (!friend) return;
      // Side by side on one seat is close enough. Otherwise people get up for a hug.
      if (!shareSeat(player, friend)) player.seat = friend.seat = null;
      for (const [a, b] of [[player, friend], [friend, player]] as const) {
        a.hearts = Math.min(maxHearts(a), a.hearts + 1);
        tellTo(a)({ type: 'hug', with: b.id });
      }
      return;
    }
    case 'give': {
      const friend = friendNear(world, player, command.to);
      if (!friend) {
        tell({ type: 'denied', reason: 'They are too far away.' });
        return;
      }
      const { item } = command;
      const count = Math.min(Math.floor(command.count), item === 'coins' ? player.coins : countOf(player.bag, item));
      if (!(count > 0)) return;
      if (item === 'coins') {
        player.coins -= count;
        friend.coins += count;
      } else {
        addTo(player.bag, item, -count);
        addTo(friend.bag, item, count);
      }
      tell({ type: 'gave', to: friend.id, item, count });
      tellTo(friend)({ type: 'gift', from: player.id, item, count });
      return;
    }
    case 'leaveNote':
      // Only a shared farm has post, and its host sees to it.
      return;
    case 'takeNote':
      if (command.id !== WELCOME.id) return;
      player.welcomed = true;
      tell({ type: 'changed' });
      return;
    case 'build': {
      const next = HOME_TIERS[world.home.tier + 1];
      if (!next || !pay(player, next.cost, tell)) return;
      world.home.tier += 1;
      // A wider house may land on yard furniture or people: tidy up and step aside.
      const house = houseFootprint(world.home.tier);
      world.home.placed = world.home.placed.filter((p) => {
        const def = FURNITURE[p.item];
        const hit = p.map === 'valley' && p.x < house.x + house.w && p.x + def.w > house.x && p.y < house.y + house.h + 1 && p.y + def.h > house.y;
        if (hit) gain(player, { [p.item]: 1 }, tell);
        return !hit;
      });
      for (const p of Object.values(world.players)) {
        if (p.map === 'valley' && !fits(world, 'valley', p.x, p.y)) Object.assign(p, DOORSTEP, { seat: null });
      }
      gainXp(player, 40, tell);
      tell({ type: 'built', tier: world.home.tier });
      return;
    }
    case 'craft': {
      const recipe = RECIPES.find((r) => r.id === command.recipe);
      if (!recipe || !pay(player, { items: recipe.needs, coins: 0 }, tell)) return;
      gain(player, { [recipe.makes]: recipe.count }, tell);
      tell({ type: 'crafted', item: recipe.makes });
      return;
    }
    case 'upgradeTools': {
      const cost = TOOL_COSTS[player.tools + 1];
      if (!cost || !pay(player, cost, tell)) return;
      player.tools += 1;
      tell({ type: 'toolsUp', level: player.tools });
      return;
    }
    case 'buy': {
      if (!NPCS[command.npc].shop?.stock.includes(command.item)) return;
      if (player.coins < buyPrice(command.item)) {
        tell({ type: 'denied', reason: 'Not enough coins.' });
        return;
      }
      earn(player, -buyPrice(command.item), tell);
      gain(player, { [command.item]: 1 }, tell);
      return;
    }
    case 'sell': {
      const count = Math.min(Math.floor(command.count), countOf(player.bag, command.item));
      if (!(count > 0)) return;
      addTo(player.bag, command.item, -count);
      earn(player, count * itemInfo(command.item).value, tell);
      return;
    }
    case 'place': {
      const reason = cannotPlace(world, player, command.item, command.x, command.y);
      if (reason) {
        tell({ type: 'denied', reason });
        return;
      }
      addTo(player.bag, command.item, -1);
      world.home.placed.push({ item: command.item, map: player.map, x: command.x, y: command.y });
      tell({ type: 'placed' });
      return;
    }
    case 'pickUp': {
      const found = placedAt(world, player.map, command.x, command.y);
      if (!found) return;
      world.home.placed.splice(world.home.placed.indexOf(found), 1);
      gain(player, { [found.item]: 1 }, tell);
      return;
    }
    case 'chat':
      player.chats[command.npc] = (player.chats[command.npc] ?? 0) + 1;
      return;
    case 'acceptQuest': {
      const quest = QUESTS[command.quest];
      if (player.quests[quest.id] || !quest.after.every((id) => player.quests[id] === 'done')) return;
      player.quests[quest.id] = 'active';
      tell({ type: 'questStarted', quest: quest.id });
      return;
    }
    case 'finishQuest': {
      const quest = QUESTS[command.quest];
      if (player.quests[quest.id] !== 'active' || !questReady(quest, questView(world, player))) return;
      for (const goal of quest.goals) if (goal.type === 'bring') takeAll(player.bag, goal.items);
      player.quests[quest.id] = 'done';
      if (quest.id === 'festival') holdFestival(world, player, tellTo);
      earn(player, quest.reward.coins, tell);
      gain(player, quest.reward.items, tell);
      gainXp(player, 30, tell);
      tell({ type: 'questDone', quest: quest.id });
      return;
    }
    case 'lightLanterns':
      if (lanternsOwed(world)) holdFestival(world, player, tellTo);
      return;
    case 'landFish': {
      const { xp, count } = catchResult(player, command.fish);
      player.caught[command.fish] = count;
      addTo(player.bag, command.fish, 1);
      gainXp(player, xp - player.xp, tell);
      tell({ type: 'landed', fish: command.fish, count });
      return;
    }
    case 'feedBird': {
      const bird = world.wild.find((b) => b.id === command.bird && b.meeting === player.id);
      if (!bird || !FISH[command.fish] || countOf(player.bag, command.fish) < 1) return;
      const { kind } = bird;
      addTo(player.bag, command.fish, -1);
      const known = (player.tastes[kind] ??= []);
      if (!known.includes(command.fish)) known.push(command.fish);
      const chance = befriendChance(kind, command.fish, command.scares, player.meals[kind] ?? 0);
      world.wild = world.wild.filter((b) => b !== bird);
      if (roll(world) >= chance) {
        // A meal it did not care for is not remembered fondly.
        if (tasteFor(kind, command.fish) !== 'dislikes') player.meals[kind] = (player.meals[kind] ?? 0) + 1;
        tell({ type: 'birdLeft', bird: kind });
        return;
      }
      const first = !player.birds[kind];
      player.birds[kind] = (player.birds[kind] ?? 0) + 1;
      delete player.meals[kind];
      // It waits in the yard if there is already a bird along: swapping is up to the player.
      player.companion ??= kind;
      gainXp(player, BIRD_XP[BIRDS[kind].rarity], tell);
      tell({ type: 'befriended', bird: kind, first });
      return;
    }
    case 'leaveBird': {
      const bird = world.wild.find((b) => b.id === command.bird && b.meeting === player.id);
      if (!bird) return;
      if (command.scared) world.wild = world.wild.filter((b) => b !== bird);
      else bird.meeting = null;
      return;
    }
  }
}

/** Skips the night (or the afternoon) once everyone here is in bed. The first alarm wakes them all. */
export function sleepTogether(world: World, tellTo: TellTo): void {
  const players = Object.values(world.players);
  if (players.length === 0 || players.some((p) => !p.abed)) return;
  world.clock = Math.min(...players.map((p) => nextTime(world.clock, WAKING[p.abed!])));
  for (const player of players) {
    player.abed = null;
    player.hearts = maxHearts(player);
    tellTo(player)({ type: 'slept' });
  }
}
