import { describe, expect, it } from 'vitest';
import { HOME_TIERS } from '../src/logic/crafting';
import { defaultSave, parseSave } from '../src/state/save';
import type { Command } from '../src/world/commands';
import { makeFoe } from '../src/world/foes';
import { seenAt } from '../src/world/seats';
import { step } from '../src/world/sim';
import { fits } from '../src/world/space';
import { center, createPlayer, createWorld, type Placed, type Player } from '../src/world/state';
import { targetFor } from '../src/world/targets';

/** The bench west of the big tree, and in front of each end of it. */
const BENCH = { x: 61, y: 40 };
const FRONT = [{ x: center(61), y: center(41) }, { x: center(62), y: center(41) }] as const;

function square(...changes: Partial<Player>[]) {
  const world = createWorld(5);
  const people = changes.map((change, i) => (world.players[`p${i}`] = Object.assign(createPlayer(`p${i}`, `P${i}`, 'pine'), { dir: 'up' }, change)));
  const run = (seconds: number, ...orders: [number, Command][]) => {
    const events = step(world, orders.map(([i, command]) => ({ player: `p${i}`, command })), 0);
    for (let t = 0; t < seconds; t += 1 / 60) events.push(...step(world, [], 1 / 60));
    return events;
  };
  return { world, people, run };
}
const ACT: Command = { type: 'act' };

describe('sitting down', () => {
  it('takes the nearest place, and shows them there without moving them', () => {
    const { world, people: [me], run } = square(FRONT[1]);
    expect(targetFor(world, me!)).toEqual({ type: 'seat', ...BENCH });
    run(1, [0, ACT]);
    expect(me!.seat).toEqual({ ...BENCH, place: 1 });
    expect(me).toMatchObject(FRONT[1]);
    expect(seenAt(world, me!)).toEqual({ x: center(62), y: 41 * 16 - 1 });
    expect(targetFor(world, me!)).toEqual({ type: 'stand' });
    run(0, [0, ACT]);
    expect(me!.seat).toBeNull();
  });

  it('ends with the first step, even one that gets nowhere', () => {
    const { world, people: [me], run } = square(FRONT[0]);
    run(0, [0, ACT]);
    run(0.1, [0, { type: 'steer', x: 0, y: -1 }]);
    expect(me!.seat).toBeNull();
    run(0.2, [0, { type: 'steer', x: 0, y: 1 }]);
    expect(me!.y).toBeGreaterThan(FRONT[0].y + 8);
    expect(fits(world, 'valley', me!.x, me!.y)).toBe(true);
  });

  it('lasts through a window or a chat', () => {
    const { people: [me], run } = square(FRONT[0]);
    run(0, [0, ACT]);
    run(1, [0, { type: 'busy', on: true }], [0, { type: 'say', text: 'comfy' }]);
    run(1, [0, { type: 'busy', on: false }]);
    expect(me!.seat).not.toBeNull();
  });

  it('gets you off your bird, and riding gets you up', () => {
    const { people: [me], run } = square({ ...FRONT[0], birds: { duck: 1 }, companion: 'duck', riding: true });
    expect(run(0, [0, ACT])).toEqual([{ player: 'p0', type: 'riding', on: false }]);
    expect(me).toMatchObject({ riding: false, seat: { place: 0 } });
    run(0, [0, { type: 'ride', on: true }]);
    expect(me).toMatchObject({ riding: true, seat: null });
  });

  it('has room for two, and only gives the last place away once', () => {
    const { world, people, run } = square(FRONT[0], FRONT[0], FRONT[1]);
    run(0, [0, ACT], [1, ACT], [2, ACT]);
    expect(people.map((p) => p.seat?.place)).toEqual([0, 1, undefined]);
    expect(targetFor(world, people[0]!)).toEqual({ type: 'player', id: 'p1' });
    expect(targetFor(world, people[2]!)?.type).not.toBe('seat');
  });

  it('goes on through a hug from beside you, but not from someone standing', () => {
    const { people, run } = square(FRONT[0], FRONT[1], { x: FRONT[0].x, y: FRONT[0].y + 14 });
    run(0, [0, ACT], [1, ACT]);
    run(0, [0, { type: 'hug', to: 'p1' }]);
    expect(people.map((p) => p.seat !== null)).toEqual([true, true, false]);
    run(0, [2, { type: 'hug', to: 'p0' }]);
    expect(people.map((p) => p.seat !== null)).toEqual([false, true, false]);
  });

  it.each(['bench', 'sofa'] as const)('lets two on one %s hug and give, though they came to it from opposite ends', (kind) => {
    const map = kind === 'bench' ? 'valley' : 'house';
    const seat = kind === 'bench' ? BENCH : { x: 5, y: 5 };
    const { world, people: [one, two], run } = square(
      { map, x: seat.x * 16 - 19, y: center(seat.y), dir: 'right' },
      { map, x: (seat.x + 2) * 16 + 19, y: center(seat.y), dir: 'left' },
    );
    if (kind === 'sofa') world.home = { tier: 2, placed: [{ item: 'sofa', map, ...seat }] };
    run(0, [0, ACT], [1, ACT]);
    expect([one!.seat, two!.seat]).toEqual([{ ...seat, place: 0 }, { ...seat, place: 1 }]);
    expect(two!.x - one!.x).toBeGreaterThan(64);
    expect(run(0, [0, { type: 'hug', to: 'p1' }]).filter((e) => e.type === 'hug')).toHaveLength(2);
    expect(run(0, [1, { type: 'give', to: 'p0', item: 'coins', count: 5 }]).map((e) => e.type)).toEqual(['gave', 'gift']);
    expect([one!.coins, two!.coins]).toEqual([25, 15]);
    // Once one of them is up, they are too far apart again.
    one!.seat = null;
    expect(run(0, [0, { type: 'give', to: 'p1', item: 'coins', count: 5 }])).toMatchObject([{ type: 'denied' }]);
  });

  it('takes a double tap for one, but a step gets you up at once', () => {
    const { people: [me], run } = square(FRONT[0], FRONT[1]);
    run(0.2, [0, ACT]);
    expect(run(0.1, [0, ACT])).toEqual([]);
    expect(me!.seat).not.toBeNull();
    run(0, [0, { type: 'steer', x: 0, y: 1 }]);
    run(1 / 60);
    expect(me!.seat).toBeNull();
    run(1, [0, { type: 'steer', x: 0, y: 0 }]);
    Object.assign(me!, FRONT[0], { dir: 'up' });
    run(0.5, [0, ACT]);
    run(0, [0, ACT]);
    expect(me!.seat).toBeNull();
  });

  it('does not open a chat with whoever is there already at a double tap', () => {
    const { run } = square(FRONT[0], FRONT[1]);
    run(1, [1, ACT]);
    run(0.2, [0, ACT]);
    expect(run(0.3, [0, ACT])).toEqual([]);
    expect(run(0, [0, ACT])).toMatchObject([{ type: 'open', target: { type: 'player', id: 'p1' } }]);
  });

  it('does not count as being in bed', () => {
    const { world, people: [me], run } = square({ ...FRONT[0], abed: 'morning' }, FRONT[1]);
    run(0, [0, ACT]);
    expect(me).toMatchObject({ abed: null, seat: { place: 0 } });
    run(0, [0, { type: 'sleep', until: 'morning' }], [1, { type: 'sleep', until: 'morning' }]);
    expect(world.clock).toBeLessThan(9 * 60);
  });

  it('does not keep grumps away, and a knock gets you up', () => {
    const { world, people: [me], run } = square(FRONT[0]);
    run(0, [0, ACT]);
    world.foes = [makeFoe(world, 'grumpkin', me!.x + 40, me!.y + 10)];
    expect(run(6).some((e) => e.type === 'hurt')).toBe(true);
    expect(me!.seat).toBeNull();
    // From a seat, a bop comes before anything else.
    Object.assign(me!, FRONT[0], { dir: 'up', seat: { ...BENCH, place: 0 } });
    world.foes = [makeFoe(world, 'grumpkin', me!.x + 10, me!.y)];
    expect(targetFor(world, me!)?.type).toBe('foe');
    run(0, [0, ACT]);
    expect(me!.seat).toBeNull();
  });

  it('is over for everyone after waking up at home', () => {
    const { world, people: [me], run } = square({ ...FRONT[0], hearts: 1 });
    run(0, [0, ACT]);
    world.foes = [makeFoe(world, 'grumpkin', me!.x + 30, me!.y + 10)];
    expect(run(6).some((e) => e.type === 'fainted')).toBe(true);
    expect(me!.seat).toBeNull();
  });
});

describe('being in bed with others about', () => {
  it('shows everyone in the bed itself, side by side', () => {
    const { world, people, run } = square(...[0, 1, 2].map(() => ({ map: 'house' as const, x: center(6), y: center(3), dir: 'right' as const })));
    world.home.tier = 1;
    run(0, [1, { type: 'sleep', until: 'morning' }]);
    expect(seenAt(world, people[1]!)).toEqual({ x: center(7), y: 4 * 16 - 4 });
    expect(seenAt(world, people[2]!)).toEqual({ x: center(6), y: center(3) });
    run(0, [0, { type: 'sleep', until: 'morning' }]);
    expect(seenAt(world, people[0]!).x - seenAt(world, people[1]!).x).toBe(8);
  });
});

describe('seats of your own', () => {
  const yard = (placed: Omit<Placed, 'map'>[], ...changes: Partial<Player>[]) => {
    const made = square(...changes);
    made.world.home.placed = placed.map((p) => ({ ...p, map: 'valley' }));
    return made;
  };

  it('can be sat on indoors, one to a chair and two to a sofa', () => {
    const { world, people, run } = square(...[4, 4, 2].map((x) => ({ map: 'house' as const, x: center(x), y: center(5) })));
    world.home = { tier: 1, placed: [{ item: 'sofa', map: 'house', x: 3, y: 4 }, { item: 'chair', map: 'house', x: 2, y: 4 }] };
    run(0, [0, ACT], [1, ACT], [2, ACT]);
    expect(people.map((p) => p.seat)).toEqual([{ x: 3, y: 4, place: 1 }, { x: 3, y: 4, place: 0 }, { x: 2, y: 4, place: 0 }]);
  });

  it('get you up when they are carried off, even if something else is put there', () => {
    const { world, people: [me], run } = yard([{ item: 'chair', x: 16, y: 46 }], { x: center(16), y: center(47), bag: { fence: 1 } });
    run(0, [0, ACT]);
    expect(me!.seat).toEqual({ x: 16, y: 46, place: 0 });
    run(0, [0, { type: 'place', item: 'fence', x: 16, y: 46 }]);
    expect(me!.seat).not.toBeNull();
    run(0, [0, { type: 'pickUp', x: 16, y: 46 }], [0, { type: 'place', item: 'fence', x: 16, y: 46 }]);
    expect(me).toMatchObject({ seat: null, bag: { chair: 1 }, x: center(16), y: center(47) });
    expect(fits(world, 'valley', me!.x, me!.y)).toBe(true);
  });

  it('get you up when a bigger house lands on them, or on where you stood', () => {
    // One chair is under the new house. The other is just clear of it, but was sat on from where the house will be.
    const { world, people, run } = yard([{ item: 'chair', x: 20, y: 41 }, { item: 'chair', x: 19, y: 40 }],
      { x: center(20), y: center(42), bag: { ...HOME_TIERS[1]!.cost.items } }, { x: center(20), y: center(40), dir: 'left' });
    run(0, [0, ACT], [1, ACT]);
    expect(people.map((p) => p.seat)).toEqual([{ x: 20, y: 41, place: 0 }, { x: 19, y: 40, place: 0 }]);
    run(0, [0, { type: 'build' }]);
    expect(world.home.tier).toBe(1);
    for (const p of people) {
      expect(p.seat).toBeNull();
      expect(fits(world, 'valley', p.x, p.y)).toBe(true);
    }
  });

  it('are not remembered in a save', () => {
    const save = defaultSave();
    save.world.players.p1 = Object.assign(createPlayer('p1', 'Zosh', 'pine'), FRONT[0], { seat: { ...BENCH, place: 0 } });
    save.me = 'p1';
    expect(parseSave(JSON.stringify(save))!.world.players.p1).toMatchObject({ ...FRONT[0], seat: null });
  });

  it('are not where anyone from an older save stands', () => {
    // Both benches in the square have moved over by a tile since.
    for (const x of [61, 70]) {
      const save = defaultSave();
      save.world.players.p1 = Object.assign(createPlayer('p1', 'Zosh', 'pine'), { x: center(x), y: center(40) });
      save.me = 'p1';
      const { world } = parseSave(JSON.stringify(save))!;
      expect(fits(world, 'valley', world.players.p1!.x, world.players.p1!.y)).toBe(true);
    }
  });
});
