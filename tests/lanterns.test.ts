import { describe, expect, it } from 'vitest';
import { darkness, dayNumber, EVENING, isNight } from '../src/logic/clock';
import { addWish, duskClock, fallsDark, FESTIVAL_MINUTES, festivalLanterns, festivalTime, LANTERN_SECONDS, lanternAt, type Lantern } from '../src/logic/lanterns';
import { NPC_IDS, NPCS, smallTalk } from '../src/logic/townsfolk';
import { readWorld } from '../src/state/save';
import { makeFoe } from '../src/world/foes';
import { getMap } from '../src/world/map';
import { step } from '../src/world/sim';
import { fits } from '../src/world/space';
import { createPlayer, createWorld, type Player, type WorldEvent } from '../src/world/state';
import { targetFor } from '../src/world/targets';

const HOUR = 60;
/** In front of the big tree, looking up at it. */
const BY_TREE = { x: 66 * 16, y: 45 * 16, dir: 'up' } as const;

function farm(clock: number, ...names: string[]) {
  const world = createWorld(5);
  world.clock = clock;
  for (const [i, name] of names.entries()) world.players[name] = Object.assign(createPlayer(name, name, 'pine'), BY_TREE, { x: BY_TREE.x + i * 16 });
  const send = (player: string, command: Parameters<typeof step>[1][number]['command'], dt = 0) => step(world, [{ player, command }], dt);
  const wait = (seconds: number) => {
    const events: WorldEvent[] = [];
    for (let t = 0; t < seconds; t += 0.05) events.push(...step(world, [], 0.05));
    return events;
  };
  return { world, send, wait };
}
const ready = (player: Player) => Object.assign(player, { quests: { festival: 'active' }, birds: { duck: 1, robin: 1, owl: 1, heron: 1 } });

describe('the Lantern Festival', () => {
  it('brings the evening of the same day, or starts at once at night', () => {
    for (const hour of [6, 8, 12, 17, 19]) {
      const at = festivalTime(3 * 24 * HOUR + hour * HOUR);
      expect(at).toBe(3 * 24 * HOUR + EVENING + 60);
      expect(dayNumber(at)).toBe(4);
    }
    for (const hour of [20, 22, 24, 27]) expect(festivalTime(hour * HOUR)).toBe(hour * HOUR);
    // With hardly any night left, it waits for the next.
    expect(festivalTime(29 * HOUR)).toBe(24 * HOUR + EVENING + 60);
  });

  it('is held for whoever finishes the quest, on a shared clock', () => {
    const { world, send } = farm(10 * HOUR, 'Zosh', 'Sam');
    world.home.tier = 3;
    ready(world.players.Zosh!);
    const events = send('Zosh', { type: 'finishQuest', quest: 'festival' });
    expect(events).toContainEqual({ type: 'questDone', quest: 'festival', player: 'Zosh' });
    expect(world.festival).toBe(true);
    expect(isNight(world.clock)).toBe(true);
    expect(world.lanterns).toEqual({ from: world.clock, until: world.clock + FESTIVAL_MINUTES });
    expect(world.players.Sam).toMatchObject({ coins: 20, quests: {} });
  });

  it('wakes those napping till evening, and lets those asleep till morning be', () => {
    const { world, send } = farm(10 * HOUR, 'Zosh', 'Sam', 'Wren');
    world.home.tier = 3;
    ready(world.players.Zosh!);
    Object.assign(world.players.Sam!, { abed: 'evening', hearts: 2 });
    world.players.Wren!.abed = 'morning';
    const events = send('Zosh', { type: 'finishQuest', quest: 'festival' });
    expect(events.filter((e) => e.type === 'slept').map((e) => e.player)).toEqual(['Sam']);
    expect(world.players.Sam).toMatchObject({ abed: null, hearts: 5 });
    expect(world.players.Wren!.abed).toBe('morning');
  });

  it('never moves the clock while one is going, however late', () => {
    // The first is lit at 3:54 am and the second at 4:33, or when only the last lanterns are left.
    for (const seconds of [19.5, FESTIVAL_MINUTES / 2 + 10]) {
      const { world, send, wait } = farm(27 * HOUR + 54, 'Zosh', 'Sam');
      world.home.tier = 3;
      ready(world.players.Zosh!);
      ready(world.players.Sam!);
      send('Zosh', { type: 'finishQuest', quest: 'festival' });
      expect(world.clock).toBe(27 * HOUR + 54);
      wait(seconds);
      const { clock } = world;
      const before = festivalLanterns(world.lanterns!, clock);
      expect(before.length).toBeGreaterThan(5);
      send('Sam', { type: 'finishQuest', quest: 'festival' });
      expect(world.clock).toBe(clock);
      expect(festivalLanterns(world.lanterns!, clock)).toEqual(expect.arrayContaining(before));
      expect(world.lanterns!.until).toBe(clock + FESTIVAL_MINUTES);
    }
  });

  it('is not held for asking, unless it was before there were lanterns', () => {
    const { world, send } = farm(10 * HOUR, 'Zosh');
    expect(send('Zosh', { type: 'lightLanterns' })).toEqual([]);
    expect(world).toMatchObject({ festival: false, lanterns: null, clock: 10 * HOUR });
    world.festival = true;
    expect(send('Zosh', { type: 'lightLanterns' })).toEqual([{ type: 'lanternsLit', player: 'Zosh' }]);
    expect(isNight(world.clock)).toBe(true);
    expect(world.players.Zosh).toMatchObject({ coins: 20, xp: 0, bag: {} });
    expect(send('Zosh', { type: 'lightLanterns' })).toEqual([]);
  });

  it('loses nobody anything when it skips the day, just before morning', () => {
    const { world, send, wait } = farm(29 * HOUR, 'Zosh', 'Sam', 'Wren');
    world.home.tier = 3;
    ready(world.players.Zosh!);
    Object.assign(world.players.Sam!, { abed: 'morning', hearts: 2 });
    const wren = world.players.Wren!;
    // Wren is far off with a bird, on the stump of a tree, beside a grump.
    const stump = getMap('valley', 3).nodes.find((n) => n.kind === 'tree' && n.x < 60 && n.y > 60)!;
    Object.assign(wren, { x: stump.x * 16 + 8, y: stump.y * 16 + 12, busy: true });
    world.nodes = { [stump.id]: { hits: 0, back: 30 * HOUR }, '1,1': { hits: 3, back: 0 } };
    world.wild = [{ id: 900, kind: 'robin', x: wren.x + 20, y: wren.y, toX: wren.x, toY: wren.y, facing: 1, rest: 1, stay: 90, meeting: 'Wren' }];
    world.foes = [makeFoe(world, 'grumpkin', wren.x + 120, wren.y)];
    const foe = world.foes[0]!.id;
    const before = JSON.stringify([wren.bag, wren.hearts, wren.x, wren.y]);
    const events = send('Zosh', { type: 'finishQuest', quest: 'festival' });
    expect(world.clock).toBe(24 * HOUR + EVENING + 60);
    // Sam's morning has been and gone, so Sam is up, rested, and in time for the lanterns.
    expect(events.filter((e) => e.type === 'slept').map((e) => e.player)).toEqual(['Sam']);
    expect(world.players.Sam).toMatchObject({ abed: null, hearts: 5 });
    wait(3);
    expect(world.wild.find((b) => b.id === 900)?.meeting).toBe('Wren');
    expect(world.foes.some((f) => f.id === foe)).toBe(true);
    expect(world.nodes).toEqual({ '1,1': { hits: 3, back: 0 } });
    expect(JSON.stringify([wren.bag, wren.hearts, wren.x, wren.y])).toBe(before);
    // The tree grew back around Wren, who can walk out of it.
    expect(fits(world, 'valley', wren.x, wren.y)).toBe(false);
    send('Wren', { type: 'busy', on: false });
    send('Wren', { type: 'steer', x: 1, y: 0 });
    wait(1);
    expect(fits(world, 'valley', wren.x, wren.y)).toBe(true);
  });

  it('goes on for longer, without a jump, if a friend finishes during it', () => {
    const { world, send, wait } = farm(21 * HOUR, 'Zosh', 'Sam');
    world.home.tier = 3;
    ready(world.players.Zosh!);
    ready(world.players.Sam!);
    send('Zosh', { type: 'finishQuest', quest: 'festival' });
    const { from } = world.lanterns!;
    wait(30);
    const before = festivalLanterns(world.lanterns!, world.clock);
    send('Sam', { type: 'finishQuest', quest: 'festival' });
    expect(world.lanterns).toEqual({ from, until: world.clock + FESTIVAL_MINUTES });
    expect(festivalLanterns(world.lanterns!, world.clock)).toEqual(before);
  });

  it('fills the sky for a while, then empties it', () => {
    const festival = { from: 1000, until: 1000 + FESTIVAL_MINUTES };
    const count = (seconds: number) => festivalLanterns(festival, 1000 + seconds * 2).length;
    expect(count(0)).toBe(0);
    for (const t of [12, 30, 60, 110]) {
      expect(count(t)).toBeGreaterThan(20);
      expect(count(t)).toBeLessThan(60);
    }
    expect(count(FESTIVAL_MINUTES / 2 + LANTERN_SECONDS + 1)).toBe(0);
    // Every one in the air is there from its start to its end.
    const paths = new Map<number, number>();
    for (let t = 0; t < 150; t += 0.5) for (const l of festivalLanterns(festival, 1000 + t * 2)) paths.set(l.paper, (paths.get(l.paper) ?? 0) + 0.5);
    for (const seconds of paths.values()) expect(Math.abs(seconds - LANTERN_SECONDS)).toBeLessThanOrEqual(0.5);
  });

  it('shows evening falling through the afternoon light, ending at the real time', () => {
    const from = 24 * HOUR + 8 * HOUR;
    const to = festivalTime(from);
    expect(fallsDark(from, to)).toBe(true);
    let last = -1;
    for (let t = 0; t <= 1.001; t += 0.05) {
      const dark = darkness(duskClock(from, to, t));
      expect(dark).toBeGreaterThanOrEqual(last);
      last = dark;
    }
    expect(darkness(duskClock(from, to, 0))).toBe(0);
    expect(duskClock(from, to, 1)).toBe(to);
    expect(duskClock(24 * HOUR + 19.5 * HOUR, to, 0)).toBe(24 * HOUR + 19.5 * HOUR);
    expect(fallsDark(21 * HOUR, 21 * HOUR)).toBe(false);
    expect(fallsDark(28 * HOUR, festivalTime(28 * HOUR + 30))).toBe(false);
  });

  it('is stored, and a farm from before it still loads', () => {
    const world = createWorld(1);
    world.lanterns = { from: 1260, until: 1500 };
    expect(readWorld(JSON.parse(JSON.stringify(world))).lanterns).toEqual(world.lanterns);
    const { lanterns: _, ...old } = { ...world, festival: true };
    expect(readWorld(JSON.parse(JSON.stringify(old)))).toMatchObject({ lanterns: null, festival: true });
    expect(readWorld({ lanterns: { from: 'x' } }).lanterns).toBeNull();
  });
});

describe('wish lanterns', () => {
  it('can be let go at the big tree on any night after the festival', () => {
    const { world, send, wait } = farm(22 * HOUR, 'Zosh');
    const me = world.players.Zosh!;
    expect(targetFor(world, me)).toBeNull();
    world.festival = true;
    expect(targetFor(world, me)).toEqual({ type: 'wish' });
    const bag = JSON.stringify([me.bag, me.coins]);
    expect(send('Zosh', { type: 'act' })).toEqual([{ type: 'wish', x: me.x, y: me.y, at: world.clock, player: 'Zosh' }]);
    // A moment to light the next, and then as many as they like.
    expect(send('Zosh', { type: 'act' })).toEqual([]);
    for (let i = 0; i < 5; i++) {
      wait(2.1);
      expect(send('Zosh', { type: 'act' })).toHaveLength(1);
    }
    expect(JSON.stringify([me.bag, me.coins])).toBe(bag);
    expect(me.swing).toBe(0);
    world.clock = 12 * HOUR;
    expect(targetFor(world, me)).toBeNull();
  });

  it('do not get in the way of a friend you turn to', () => {
    const { world } = farm(22 * HOUR, 'Zosh', 'Sam');
    world.festival = true;
    expect(targetFor(world, world.players.Zosh!)).toEqual({ type: 'wish' });
    world.players.Zosh!.dir = 'right';
    expect(targetFor(world, world.players.Zosh!)).toEqual({ type: 'player', id: 'Sam' });
  });

  it('leave the benches by the tree for sitting on', () => {
    const { world, send } = farm(22 * HOUR, 'Zosh', 'Sam');
    world.festival = true;
    const me = world.players.Zosh!;
    // In front of the bench to the left of the tree, and then on it.
    Object.assign(me, { x: 62 * 16 + 8, y: 42 * 16, dir: 'up' });
    expect(targetFor(world, me)).toEqual({ type: 'seat', x: 61, y: 40 });
    send('Zosh', { type: 'act' });
    expect(targetFor(world, me)).toEqual({ type: 'stand' });
    Object.assign(world.players.Sam!, { x: 61 * 16 + 8, y: 42 * 16, dir: 'up' });
    send('Sam', { type: 'act' });
    expect(targetFor(world, me)).toEqual({ type: 'player', id: 'Sam' });
    send('Zosh', { type: 'stand' });
    Object.assign(me, BY_TREE);
    expect(targetFor(world, me)).toEqual({ type: 'wish' });
  });

  const wish = (by: string, x: number, at: number): Lantern & { by: string } => ({ by, x, y: 700, at, paper: 1 });

  it('rise slowly, and hardly move when things are to be still', () => {
    const one = wish('Zosh', 1000, 1300);
    let last = Infinity;
    for (let s = 1; s <= LANTERN_SECONDS; s++) {
      const { x, y } = lanternAt(one, 1300 + s * 2);
      expect(y).toBeLessThan(last);
      if (s > 1) expect(last - y).toBeLessThan(14);
      expect(Math.abs(x - 1000)).toBeLessThan(40);
      last = y;
    }
    expect(700 - last).toBeGreaterThan(150);
    expect(700 - lanternAt(one, 1300 + LANTERN_SECONDS * 2, true).y).toBeLessThan(60);
    // Heard of before this phone's clock got there.
    expect(lanternAt(one, 1295)).toEqual({ x: 1000, y: 700 });
  });

  it('rise side by side when let go together', () => {
    let air = addWish([], wish('Zosh', 1000, 1300));
    air = addWish(air, wish('Sam', 1004, 1304));
    air = addWish(air, wish('Wren', 1040, 1306));
    air = addWish(air, wish('Pip', 990, 1307));
    const places = air.map((l) => lanternAt(l, 1330));
    for (const p of places) expect(Math.abs(p.y - places[0]!.y)).toBeLessThan(0.01);
    const xs = places.map((p) => p.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeGreaterThan(11);
    expect(xs.at(-1)! - xs[0]!).toBeLessThan(60);
  });

  it('go their own way when it is the same person, or much later', () => {
    let air = addWish([], wish('Zosh', 1000, 1300));
    air = addWish(air, wish('Zosh', 1000, 1304));
    expect(air.every((l) => !l.party)).toBe(true);
    air = addWish(air, wish('Sam', 1000, 1320));
    expect(air.every((l) => !l.party)).toBe(true);
    expect(addWish(air, wish('Sam', 1000, 1400))).toHaveLength(1);
  });
});

describe('small talk', () => {
  it('only says there used to be a festival until there is one again', () => {
    expect(smallTalk('maple', false, false).join()).toContain('used to hold a Lantern Festival');
    for (const night of [false, true]) {
      const after = smallTalk('maple', night, true).join();
      expect(after).not.toContain('used to');
      expect(after).toContain('wish lantern');
    }
    for (const id of NPC_IDS) expect(smallTalk(id, false, true)).toHaveLength(NPCS[id].lines.length);
  });
});
