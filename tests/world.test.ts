import { describe, expect, it } from 'vitest';
import { HOME_TIERS } from '../src/logic/crafting';
import { addTo, type Bag, type ItemId } from '../src/logic/items';
import { QUEST_IDS, QUESTS } from '../src/logic/quests';
import { NPC_IDS } from '../src/logic/townsfolk';
import type { Command } from '../src/world/commands';
import { makeFoe } from '../src/world/foes';
import { bedAt, getMap, GLADE, T, terrainAt, waterAt } from '../src/world/map';
import { step, WALK } from '../src/world/sim';
import { blocked } from '../src/world/space';
import { birdName, center, createPlayer, createWorld, DOORSTEP, type Player, type World, type WorldEvent } from '../src/world/state';
import { targetFor } from '../src/world/targets';

function farm(changes: Partial<Player> = {}) {
  const world = createWorld(5);
  const me = createPlayer('me', 'Josh', 'pine');
  Object.assign(me, changes);
  world.players.me = me;
  const events: WorldEvent[] = [];
  const run = (seconds: number, ...commands: Command[]) => {
    const now = step(world, commands.map((command) => ({ player: 'me', command })), 0);
    for (let t = 0; t < seconds; t += 1 / 60) now.push(...step(world, [], 1 / 60));
    events.push(...now);
    return now;
  };
  return { world, me, events, run };
}

const types = (events: WorldEvent[]) => events.map((e) => e.type);

/** Every tile that can be walked to from the front door. */
function reachable(world: World): Set<string> {
  const start = [Math.floor(DOORSTEP.x / 16), Math.floor(DOORSTEP.y / 16)] as const;
  const seen = new Set([start.join()]);
  const queue: (readonly [number, number])[] = [start];
  for (const [x, y] of queue) {
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      if (seen.has(`${nx},${ny}`) || blocked(world, 'valley', nx, ny)) continue;
      seen.add(`${nx},${ny}`);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

describe('the valley', () => {
  it.each([0, 1, 2, 3])('can all be reached on foot with home tier %i', (tier) => {
    const world = createWorld(1);
    world.home.tier = tier;
    const map = getMap('valley', tier);
    const ok = reachable(world);
    const near = (x: number, y: number) => [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].some((p) => ok.has(p.join()));
    expect(map.npcs.map((n) => n.id).sort()).toEqual([...NPC_IDS].sort());
    for (const npc of map.npcs) expect(near(npc.x, npc.y), npc.id).toBe(true);
    for (const prop of map.props) {
      if (prop.kind === 'sign' || prop.kind === 'workbench') expect(near(prop.x, prop.y), `${prop.kind} ${prop.x},${prop.y}`).toBe(true);
    }
    expect(ok.has(`${GLADE.x},${GLADE.y}`)).toBe(true);
    // Trees can be boxed in by other trees, which can be felled, but nearly all are in reach.
    const reached = map.nodes.filter((n) => near(n.x, n.y));
    expect(reached.length / map.nodes.length).toBeGreaterThan(0.95);
    // There is somewhere to fish in each kind of water.
    const shores = new Set<string>();
    for (const key of ok) {
      const [x, y] = key.split(',').map(Number) as [number, number];
      if (terrainAt(map, x, y - 1) === T.water) shores.add(waterAt(x, y - 1));
    }
    expect([...shores].sort()).toEqual(['lake', 'pond', 'river']);
  });

  it('has plenty of everything the homes need', () => {
    const kinds = getMap('valley', 0).nodes.map((n) => n.kind);
    const count = (...k: string[]) => kinds.filter((n) => k.includes(n)).length;
    expect(count('tree', 'pine', 'frostpine')).toBeGreaterThan(80);
    expect(count('rock')).toBeGreaterThan(20);
    expect(count('crystal')).toBeGreaterThan(8);
    expect(count('bush')).toBeGreaterThan(15);
  });
});

describe('getting about', () => {
  /** The road out of the farm, clear for a good way east. */
  const ROAD = { x: center(32), y: center(45) };

  it('walks at walking pace, whatever the frame rate, and stops when asked', () => {
    const { me, run } = farm(ROAD);
    const from = me.x;
    run(1, { type: 'steer', x: 5, y: 0 });
    expect(me.x - from).toBeCloseTo(WALK, -1);
    expect(me.dir).toBe('right');
    const stopped = me.x;
    run(1, { type: 'steer', x: 0, y: 0 });
    expect(me.x).toBe(stopped);
  });

  it('is faster on a bird, and faster still on a rarer one', () => {
    const distance = (bird: 'duck' | 'swan') => {
      const { me, run } = farm({ ...ROAD, birds: { [bird]: 1 }, companion: bird });
      run(0.8, { type: 'ride', on: true }, { type: 'steer', x: 1, y: 0 });
      return me.x - ROAD.x;
    };
    expect(distance('duck')).toBeGreaterThan(WALK * 0.8 * 1.3);
    expect(distance('swan')).toBeGreaterThan(distance('duck') * 1.5);
  });

  it('cannot walk through the house or ride without a bird', () => {
    const { me, run } = farm();
    run(2, { type: 'steer', x: 0, y: -1 });
    expect(me.y).toBeGreaterThan(DOORSTEP.y - 16);
    expect(types(run(0, { type: 'ride', on: true }))).toEqual(['denied']);
    expect(me.riding).toBe(false);
  });
});

describe('gathering', () => {
  it('fells a tree in a few swings, then it grows back', () => {
    const { world, me, run } = farm();
    const tree = getMap('valley', 0).nodes.find((n) => n.kind === 'tree' && !blocked(world, 'valley', n.x, n.y + 1))!;
    Object.assign(me, { x: center(tree.x), y: center(tree.y + 1), dir: 'up' });
    expect(targetFor(world, me)).toEqual({ type: 'node', id: tree.id });
    const all = [...run(0.5, { type: 'act' }), ...run(0.5, { type: 'act' }), ...run(0.5, { type: 'act' })];
    expect(types(all).filter((t) => t === 'tap')).toHaveLength(2);
    expect(types(all)).toContain('felled');
    expect(me.bag.wood).toBeGreaterThanOrEqual(3);
    expect(blocked(world, 'valley', tree.x, tree.y)).toBe(false);
    world.clock += 1000;
    expect(blocked(world, 'valley', tree.x, tree.y)).toBe(true);
  });
});

describe('home', () => {
  it('goes from tent to farmhouse, taking the materials each time', () => {
    const { world, me, run } = farm({ coins: 1000 });
    expect(types(run(0, { type: 'build' }))).toEqual(['denied']);
    for (let tier = 1; tier < HOME_TIERS.length; tier++) {
      me.bag = { ...HOME_TIERS[tier]!.cost.items };
      expect(types(run(0, { type: 'build' }))).toContain('built');
      expect(world.home.tier).toBe(tier);
      expect(me.bag).toEqual({});
    }
    expect(me.coins).toBe(1000 - 150 - 400);
    expect(run(0, { type: 'build' })).toEqual([]);
  });

  it('can be entered, slept in and left', () => {
    const { world, me, run } = farm();
    world.home.tier = 1;
    me.dir = 'up';
    run(0, { type: 'act' });
    expect(me.map).toBe('house');
    expect(run(0, { type: 'sleep', until: 'morning' })).toEqual([]);
    const bed = bedAt(1);
    Object.assign(me, { x: center(bed.x - 1), y: center(bed.y), dir: 'right', hearts: 1 });
    expect(types(run(0, { type: 'sleep', until: 'morning' }))).toEqual(['slept']);
    expect(me.hearts).toBe(5);
    const { door } = getMap('house', 1);
    Object.assign(me, { x: center(door.x), y: door.y * 16 - 2, dir: 'down' });
    run(0, { type: 'act' });
    expect(me.map).toBe('valley');
  });

  it('lets furniture go where it fits, and gives it back', () => {
    const { world, me, run } = farm({ bag: { lamp: 2, fence: 1, rug: 1 }, map: 'house' });
    world.home.tier = 1;
    const { door } = getMap('house', 1);
    Object.assign(me, { x: center(2), y: center(5) });
    const place = (item: 'lamp' | 'fence' | 'rug', x: number, y: number) => types(run(0, { type: 'place', item, x, y }))[0];
    expect(place('fence', 3, 3)).toBe('denied');
    expect(place('lamp', door.x, door.y - 1)).toBe('denied');
    expect(place('lamp', 2, 5)).toBe('denied');
    expect(place('lamp', 0, 0)).toBe('denied');
    expect(place('rug', 3, 3)).toBe('placed');
    expect(place('lamp', 3, 3)).toBe('placed');
    expect(place('lamp', 3, 3)).toBe('denied');
    // The lamp stands on the rug, so it comes up first.
    run(0, { type: 'pickUp', x: 3, y: 3 });
    expect(me.bag).toEqual({ lamp: 2, fence: 1 });
    run(0, { type: 'pickUp', x: 3, y: 3 });
    expect(me.bag).toEqual({ lamp: 2, fence: 1, rug: 1 });
  });
});

describe('grumps', () => {
  const FIELD = { x: center(21), y: center(47) };

  it('cheer up after a few bops and leave fluff', () => {
    const { world, me, run } = farm({ ...FIELD, dir: 'right' });
    world.foes = [makeFoe(world, 'grumpkin', FIELD.x + 20, FIELD.y)];
    const all: WorldEvent[] = [];
    for (let i = 0; i < 3; i++) {
      all.push(...run(0.4, { type: 'steer', x: 1, y: 0 }, { type: 'act' }));
    }
    expect(types(all)).toContain('cheered');
    expect(me.shooed.grumpkin).toBe(1);
    expect(me.bag.fluff).toBeGreaterThanOrEqual(1);
  });

  it('pounce on someone standing about, who wakes up at home having lost nothing', () => {
    const { world, me, run } = farm({ ...FIELD, bag: { wood: 5 }, hearts: 1 });
    world.foes = [makeFoe(world, 'grumpkin', FIELD.x + 40, FIELD.y)];
    const seen = types(run(6));
    expect(seen).toContain('hurt');
    expect(seen).toContain('fainted');
    expect(me).toMatchObject({ hearts: 5, coins: 20, bag: { wood: 5 } });
  });

  it('stay what you are aiming at after a bop, tree or no tree', () => {
    const { world, me, run } = farm({ ...FIELD, dir: 'right' });
    const node = getMap('valley', 0).nodes.find((n) => n.kind === 'tree' && !blocked(world, 'valley', n.x, n.y + 1) && !blocked(world, 'valley', n.x + 1, n.y + 1) && !blocked(world, 'valley', n.x + 2, n.y + 1) && !blocked(world, 'valley', n.x + 3, n.y + 1))!;
    Object.assign(me, { x: center(node.x), y: center(node.y + 1), dir: 'up' });
    const foe = makeFoe(world, 'frostling', me.x + 28, me.y);
    // One that has not been bopped only counts in reach.
    foe.x = me.x + 34;
    world.foes = [foe];
    expect(targetFor(world, me)).toEqual({ type: 'node', id: node.id });
    foe.x = me.x + 28;
    run(0, { type: 'act' });
    expect(foe.x).toBeGreaterThan(me.x + 34);
    const seen: WorldEvent[] = [];
    for (let i = 0; i < 40 && world.foes.length > 0; i++) {
      expect(targetFor(world, me)).toEqual({ type: 'foe', id: foe.id });
      seen.push(...run(0.05, { type: 'act' }));
    }
    expect(types(seen)).toContain('bop');
    expect(types(seen)).not.toContain('tap');
    // Far off or gone, it leaves the tree to be gathered.
    Object.assign(me, { x: center(node.x), y: center(node.y + 1), dir: 'up' });
    world.foes = [Object.assign(foe, { x: me.x + 50, y: me.y })];
    expect(targetFor(world, me)).toEqual({ type: 'node', id: node.id });
    world.foes = [];
    expect(targetFor(world, me)).toEqual({ type: 'node', id: node.id });
  });

  it('leave anyone busy alone', () => {
    const { world, run } = farm({ ...FIELD, busy: true });
    world.foes = [makeFoe(world, 'grumpkin', FIELD.x + 20, FIELD.y)];
    expect(types(run(8))).not.toContain('hurt');
  });
});

describe('quests', () => {
  it('are asked for, tracked and rewarded once', () => {
    const { me, run } = farm();
    run(0, { type: 'finishQuest', quest: 'firewood' });
    expect(me.quests).toEqual({});
    expect(types(run(0, { type: 'acceptQuest', quest: 'firewood' }))).toEqual(['questStarted']);
    run(0, { type: 'finishQuest', quest: 'firewood' });
    expect(me.quests.firewood).toBe('active');
    me.bag.wood = 12;
    run(0, { type: 'finishQuest', quest: 'firewood' }, { type: 'finishQuest', quest: 'firewood' });
    expect(me).toMatchObject({ coins: 60, bag: { wood: 2, lantern: 1, cocoa: 2 }, quests: { firewood: 'done' } });
  });

  it('cannot be jumped ahead', () => {
    const { me, run } = farm();
    run(0, { type: 'acceptQuest', quest: 'festival' });
    expect(me.quests).toEqual({});
  });

  it('only depend on quests that exist and can be finished in order', () => {
    const done = new Set<string>();
    for (let pass = 0; pass < 12; pass++) for (const q of Object.values(QUESTS)) if (q.after.every((id) => done.has(id))) done.add(q.id);
    expect(done.size).toBe(Object.keys(QUESTS).length);
  });
});

describe('the whole story', () => {
  it('can be played from the tent to the Lantern Festival', () => {
    const { world, me, run } = farm({ coins: 0 });
    for (let pass = 0; pass < QUEST_IDS.length; pass++) {
      for (const id of QUEST_IDS) {
        run(0, { type: 'acceptQuest', quest: id });
        if (me.quests[id] !== 'active') continue;
        for (const goal of QUESTS[id].goals) {
          if (goal.type === 'bring') for (const [item, n] of Object.entries(goal.items) as [ItemId, number][]) addTo(me.bag, item, n);
          else if (goal.type === 'shoo') me.shooed[goal.foe] = goal.count;
          else if (goal.type === 'birds') me.birds = { duck: 1, robin: 1, owl: 1, heron: 1 };
          else while (world.home.tier < goal.tier) {
            const { items, coins } = HOME_TIERS[world.home.tier + 1]!.cost;
            for (const [item, n] of Object.entries(items) as [ItemId, number][]) addTo(me.bag, item, n);
            me.coins += coins;
            run(0, { type: 'build' });
          }
        }
        run(0, { type: 'finishQuest', quest: id });
      }
    }
    expect(QUEST_IDS.filter((id) => me.quests[id] !== 'done')).toEqual([]);
    expect(world.festival).toBe(true);
  });

  it('hands back garden furniture that a bigger house would cover', () => {
    const { world, me, run } = farm({ bag: { ...HOME_TIERS[1]!.cost.items } });
    world.home.placed = [{ item: 'lantern', map: 'valley', x: 20, y: 40 }, { item: 'lantern', map: 'valley', x: 16, y: 46 }];
    run(0, { type: 'build' });
    expect(world.home.placed).toEqual([{ item: 'lantern', map: 'valley', x: 16, y: 46 }]);
    expect(me.bag).toEqual({ lantern: 1 });
  });
});

describe('birds', () => {
  const meet = (bag: Bag, seed: number) => {
    const farmed = farm({ bag });
    farmed.world.seed = seed;
    farmed.world.wild = [{ id: 900, kind: 'robin', x: 0, y: 0, toX: 0, toY: 0, facing: 1, rest: 9, stay: 99, meeting: 'me' }];
    return farmed;
  };

  it('eat the fish and mostly stay when they love it', () => {
    let friends = 0;
    for (let seed = 0; seed < 200; seed++) {
      const { me, run } = meet({ ginger: 1 }, seed);
      run(0, { type: 'feedBird', bird: 900, fish: 'ginger', scares: 0 });
      expect(me.bag.ginger).toBeUndefined();
      expect(me.tastes.robin).toEqual(['ginger']);
      if (me.companion === 'robin') friends++;
      else expect(me.meals.robin).toBe(1);
    }
    // 0.55 + 0.4 = 95%.
    expect(friends).toBeGreaterThan(178);
    expect(friends).toBeLessThan(200);
  });

  it('never take the place of the one you are with', () => {
    for (let seed = 0; seed < 5; seed++) {
      const { me, run } = meet({ ginger: 1 }, seed);
      Object.assign(me, { birds: { duck: 1 }, companion: 'duck' });
      run(0, { type: 'feedBird', bird: 900, fish: 'ginger', scares: 0 });
      expect(me.companion).toBe('duck');
      expect(me.birds.duck).toBe(1);
      if (!me.birds.robin) continue;
      run(0, { type: 'companion', bird: 'robin' });
      expect(me).toMatchObject({ companion: 'robin', birds: { duck: 1, robin: 1 } });
      return;
    }
    throw new Error('No robin stayed.');
  });

  it('can be named, renamed and unnamed, but only your own', () => {
    const { me, run } = farm({ birds: { duck: 1 } });
    run(0, { type: 'nameBird', bird: 'duck', name: '  Sir   Quacks a lot ' }, { type: 'nameBird', bird: 'swan', name: 'Nope' });
    expect(me.birdNames).toEqual({ duck: 'Sir Quacks a' });
    expect(birdName(me, 'duck')).toBe('Sir Quacks a');
    run(0, { type: 'nameBird', bird: 'duck', name: ' ' });
    expect(birdName(me, 'duck')).toBe('Pudding Duck');
  });

  it('cannot be fed fish you do not have, or while meeting someone else', () => {
    const { me, world, run } = meet({}, 1);
    expect(run(0, { type: 'feedBird', bird: 900, fish: 'ginger', scares: 0 })).toEqual([]);
    me.bag.ginger = 1;
    world.wild[0]!.meeting = 'you';
    expect(run(0, { type: 'feedBird', bird: 900, fish: 'ginger', scares: 0 })).toEqual([]);
    expect(me.bag.ginger).toBe(1);
  });
});

describe('shops', () => {
  it('buy and sell for coins, and never give credit', () => {
    const { me, run } = farm({ bag: { santa: 3 }, coins: 0 });
    run(0, { type: 'sell', item: 'santa', count: 99 });
    expect(me).toMatchObject({ coins: 60, bag: {} });
    run(0, { type: 'buy', npc: 'nana', item: 'cocoa' }, { type: 'buy', npc: 'nana', item: 'snowman' });
    expect(me).toMatchObject({ coins: 40, bag: { cocoa: 1 } });
    me.coins = 1;
    expect(types(run(0, { type: 'buy', npc: 'nana', item: 'cocoa' }))).toEqual(['denied']);
    run(0, { type: 'sell', item: 'wood', count: -5 });
    expect(me).toMatchObject({ coins: 1, bag: { cocoa: 1 } });
  });
});

describe('more than one player', () => {
  it('share a world and a home, but not a bag', () => {
    const { world, me } = farm({ bag: { wood: 20, stone: 8 } });
    const you = createPlayer('you', 'You', 'berry');
    world.players.you = you;
    const events = step(world, [
      { player: 'me', command: { type: 'steer', x: 1, y: 0 } },
      { player: 'you', command: { type: 'steer', x: -1, y: 0 } },
      { player: 'me', command: { type: 'build' } },
      { player: 'nobody', command: { type: 'build' } },
    ], 1 / 60);
    expect(me.x).toBeGreaterThan(you.x);
    expect(world.home.tier).toBe(1);
    expect(events.filter((e) => e.type === 'built')).toEqual([{ player: 'me', type: 'built', tier: 1 }]);
    expect(you.xp).toBe(0);
  });

  it('gives the same world for the same seed and orders', () => {
    const play = () => {
      const { world, run } = farm();
      run(3, { type: 'steer', x: 1, y: 0.2 });
      run(20, { type: 'steer', x: 0, y: 0 });
      return JSON.stringify(world);
    };
    expect(play()).toBe(play());
  });

  it('is plain JSON, ready to send', () => {
    const { world, run } = farm();
    run(5);
    expect(JSON.parse(JSON.stringify(world))).toEqual(world);
  });
});
