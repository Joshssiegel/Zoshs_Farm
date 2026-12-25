import { describe, expect, it } from 'vitest';
import { BIRD_IDS, type BirdId } from '../src/logic/birds';
import type { FurnitureId } from '../src/logic/items';
import { bedtime, createYardBirds, DOZED, roostFor, upAtNight, wayTo, type YardBird } from '../src/scenes/yardBirds';
import { HOUSE_DOOR, houseFootprint, TILE, YARD } from '../src/world/map';
import { fits } from '../src/world/space';
import { createPlayer, createWorld, type World } from '../src/world/state';

const DAY = 24 * 60;
const FAR = { x: 22 * TILE, y: 49 * TILE };

function farm(tier: number, minute: number, birds: readonly BirdId[] = BIRD_IDS) {
  const world = createWorld(5);
  world.clock = DAY + minute;
  world.home.tier = tier;
  const me = (world.players.p1 = Object.assign(createPlayer('p1', 'Zosh', 'pine'), FAR));
  for (const bird of birds) me.birds[bird] = 1;
  const yard = createYardBirds();
  let here: YardBird[] = [];
  const run = (minutes: number, still = false, each?: (birds: readonly YardBird[]) => void) => {
    for (let t = 0; t < minutes; t += 1 / 15) {
      world.clock += 1 / 15;
      here = yard.move(world, me, 1 / 30, still, () => null);
      each?.(here);
    }
    return here;
  };
  return { world, me, yard, run };
}
const put = (world: World, item: FurnitureId, x: number, y: number) => void world.home.placed.push({ item, map: 'valley', x, y });
const asleep = (birds: readonly YardBird[]) => birds.filter((b) => b.doze >= DOZED).map((b) => b.kind).sort();
const sleepy = BIRD_IDS.filter((kind) => !upAtNight(kind)).sort();

describe('where birds sleep', () => {
  it.each([0, 1, 2, 3])('has room for nine beside home %i, clear of the door, the workbench and the mailbox', (tier) => {
    const { world } = farm(tier, 0);
    const house = houseFootprint(tier);
    const { spots } = roostFor(world, 9);
    expect(spots.length).toBeGreaterThanOrEqual(9);
    for (const { x, y } of spots) {
      expect(fits(world, 'valley', x, y)).toBe(true);
      expect(x + 12).toBeLessThanOrEqual(house.x * TILE);
      expect(y).toBeLessThan(HOUSE_DOOR.y * TILE);
    }
  });

  it('keeps out of furniture, and moves to the other side of the house when there is no room', () => {
    const { world } = farm(2, 0);
    put(world, 'lantern', 18, 41);
    const beside = roostFor(world, 4);
    expect(beside.wall).toBe('right');
    expect(beside.spots.length).toBeGreaterThanOrEqual(4);
    for (const { x } of beside.spots) expect(Math.abs(x - 18.5 * TILE)).toBeGreaterThan(8);
    for (let x = YARD.x; x < 20; x++) for (let y = 38; y < 42; y++) put(world, 'snowman', x, y);
    const { spots, wall } = roostFor(world, 7);
    expect(wall).toBe('left');
    expect(spots.length).toBeGreaterThanOrEqual(7);
    // Not behind the mailbox.
    for (const { y } of spots) expect(y).toBeLessThan(42 * TILE - 20);
  });

  it('walks round the house and furniture to get there', () => {
    const { world } = farm(3, 0);
    put(world, 'table', 20, 44);
    const from = { x: 28 * TILE, y: 47 * TILE };
    const [bed] = roostFor(world, 7).spots;
    let here = from;
    for (const stop of wayTo(world, from, bed!)) {
      for (let i = 0; i <= 50; i++) expect(fits(world, 'valley', here.x + ((stop.x - here.x) * i) / 50, here.y + ((stop.y - here.y) * i) / 50)).toBe(true);
      here = stop;
    }
    expect(here).toEqual(bed);
  });
});

describe('the birds in the yard at night', () => {
  it('sends them to bed at dusk and gets them up at dawn, all but the birds of the night', () => {
    const { run } = farm(1, 19 * 60);
    expect(asleep(run(5))).toEqual([]);
    const night = run(150);
    expect(asleep(night)).toEqual(sleepy);
    expect(new Set(night.filter((b) => b.doze > 0).map((b) => `${b.x},${b.y}`)).size).toBe(sleepy.length);
    expect(asleep(run(8.5 * 60))).toEqual(sleepy);
    const day = run(90);
    expect(asleep(day)).toEqual([]);
    for (const bird of day) expect(bird).toMatchObject({ place: null, doze: 0 });
  });

  it('has them asleep already for someone who arrives late, or sleeps and naps', () => {
    const { world, run } = farm(0, 60);
    expect(asleep(run(0.05))).toEqual(sleepy);
    world.clock = 2 * DAY + 12 * 60;
    expect(asleep(run(0.05))).toEqual([]);
    world.clock = 3 * DAY + 6 * 60;
    expect(asleep(run(0.05))).toEqual(sleepy);
  });

  it('lets the others sleep on when one is asked along and another comes home', () => {
    const { me, yard, run } = farm(2, 60);
    me.companion = 'swan';
    run(1);
    const before = new Map([...yard.values()].map((b) => [b.kind, { x: b.x, y: b.y }]));
    me.companion = 'robin';
    run(1);
    expect(yard.get('p1:swan')!.doze).toBe(0);
    yard.delete('p1:robin');
    me.companion = 'swan';
    const home = run(40);
    expect(asleep(home)).toEqual(sleepy);
    for (const bird of home) if (!upAtNight(bird.kind)) expect(bird).toMatchObject(before.get(bird.kind)!);
  });

  it('shuffles over when something is put down on their bed', () => {
    const { world, run } = farm(0, 60, ['duck', 'robin']);
    const bed = { ...run(1)[0]! };
    put(world, 'snowman', Math.floor(bed.x / TILE), Math.floor((bed.y - 1) / TILE));
    const moved = run(30);
    expect(asleep(moved)).toEqual(['duck', 'robin']);
    for (const { x, y } of moved) expect(fits(world, 'valley', x, y)).toBe(true);
  });

  it('settles without a walk when motion is reduced', () => {
    const { world, run } = farm(1, 19 * 60 + 15);
    const birds = run(60, true, (all) => {
      for (const bird of all) if (bird.place !== null && bedtime(world.clock, bird.place)) expect(bird.going).toBe(false);
    });
    expect(asleep(birds)).toEqual(sleepy);
  });
});
