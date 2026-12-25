import { describe, expect, it } from 'vitest';
import { HOME_TIERS } from '../src/logic/crafting';
import { isNight } from '../src/logic/clock';
import { createRoom, foundFarm, MAX_SAID, readFarm, type FarmRecord, type Link } from '../src/server/room';
import { createUnread } from '../src/session/remarks';
import { createOnlineSession, type OnlineSession } from '../src/session/online';
import { PROTOCOL, shareOf, type Goodbye } from '../src/session/wire';
import { defaultSave, addPlayer } from '../src/state/save';
import { readCommand } from '../src/world/commands';
import { makeFoe } from '../src/world/foes';
import { seenAt } from '../src/world/seats';
import { FOE_REACH, targetFor } from '../src/world/targets';
import { lanternsOwed } from '../src/world/festival';
import { center, DOORSTEP, type World, type WorldEvent } from '../src/world/state';

/** A host and some phones joined by a pretend network, all on one pretend clock. */
function valley(latency = 0.06, change: (world: World) => void = () => {}) {
  const save = defaultSave(5);
  addPlayer(save, 'Josh', 'pine');
  change(save.world);
  const farm = foundFarm(JSON.parse(JSON.stringify(save)), 'key-josh')!;
  let made = 0;
  const room = createRoom(farm, () => `key-${++made}`);
  let time = 0;
  let queue: { at: number; run(): void }[] = [];
  const later = (run: () => void) => void queue.push({ at: time + latency, run });
  const phones: { session: OnlineSession; events: WorldEvent[]; key: string; bye: Goodbye | null; sent: number; got: number; cut(): void }[] = [];
  let online = true;

  const phone = (hello: Parameters<typeof createOnlineSession>[0]['hello']) => {
    const p = { events: [] as WorldEvent[], key: '', bye: null as Goodbye | null, sent: 0, got: 0, cut: () => {} } as (typeof phones)[number];
    p.session = createOnlineSession({
      hello,
      now: () => time * 1000,
      joined: (info) => void (p.key = info.key),
      ended: (why) => void (p.bye = why),
      connect(on) {
        let open = online;
        const link: Link = {
          send: (text) => later(() => {
            p.got += text.length;
            if (open) on.text(text);
          }),
          close: () => later(() => {
            if (open) on.closed();
            open = false;
          }),
        };
        p.cut = () => {
          open = false;
          room.leave(link);
          on.closed();
        };
        later(() => (open ? on.open() : on.closed()));
        return {
          send: (text) => {
            p.sent += 1;
            later(() => open && room.receive(link, text));
          },
          close: () => {
            if (open) later(() => room.leave(link));
            open = false;
          },
        };
      },
    });
    phones.push(p);
    return p;
  };

  const run = (seconds: number) => {
    const frames = Math.round(seconds * 60);
    for (let i = 0; i < frames; i++) {
      time += 1 / 60;
      const due = queue.filter((m) => m.at <= time);
      queue = queue.filter((m) => m.at > time);
      for (const m of due) m.run();
      if (i % 3 === 0) room.tick(0.05);
      for (const p of phones) p.events.push(...p.session.tick(1 / 60));
    }
  };
  const josh = phone({ key: 'key-josh' });
  const sam = phone({ name: 'Sam', look: 'berry' });
  run(0.6);
  return { room, farm, josh, sam, phone, run, setOnline: (on: boolean) => void (online = on) };
}

const own = (p: { session: OnlineSession }) => p.session.world.players[p.session.me]!;
const seen = (by: { session: OnlineSession }, who: { session: OnlineSession }) => by.session.world.players[who.session.me]!;
const types = (p: { events: WorldEvent[] }) => p.events.map((e) => e.type);

describe('a shared farm', () => {
  it('lets a friend in and shows each to the other', () => {
    const { josh, sam } = valley();
    expect(josh.session.state).toBe('live');
    expect(sam.session.state).toBe('live');
    expect(seen(josh, sam)).toMatchObject({ name: 'Sam', look: 'berry' });
    expect(seen(sam, josh)).toMatchObject({ name: 'Josh', look: 'pine' });
    expect(types(josh)).toContain('arrived');
    expect(sam.session.world.foes.length).toBeGreaterThan(5);
    expect(sam.session.world.wild.length).toBeGreaterThan(5);
  });

  it('walks at once on your own phone, and the same way on the other', () => {
    const { room, josh, sam, run } = valley(0.15);
    const from = own(josh).y;
    josh.session.send({ type: 'steer', x: 0, y: 1 });
    run(0.1);
    expect(own(josh).y - from).toBeGreaterThan(4);
    run(2);
    const far = own(josh).y;
    expect(far - from).toBeGreaterThan(100);
    josh.session.send({ type: 'steer', x: 0, y: 0 });
    run(0.8);
    expect(own(josh).y).toBeCloseTo(far, 5);
    expect(seen(sam, josh).y).toBeCloseTo(far, -1);
    expect(seen(sam, josh).moving).toBe(false);
    expect(room.store().world.players.p1!.y).toBeCloseTo(far, 5);
  });

  it('does not believe in teleporting or walking through walls', () => {
    const { josh, sam, run } = valley();
    own(josh).x += 700;
    run(0.5);
    expect(own(josh).x).toBeCloseTo(DOORSTEP.x, -2);
    expect(seen(sam, josh).x).toBeCloseTo(DOORSTEP.x, -2);
    const water = { x: center(20), y: center(60) };
    Object.assign(own(josh), { x: water.x, y: water.y });
    run(0.5);
    expect(own(josh).y).toBeLessThan(water.y - 100);
  });

  it('shares the home but not the bag', () => {
    const { josh, sam, run } = valley(0.06, (w) => {
      Object.assign(w.players.p1!, { bag: { ...HOME_TIERS[1]!.cost.items }, coins: 500 });
    });
    josh.session.send({ type: 'build' });
    run(0.4);
    expect(sam.session.world.home.tier).toBe(1);
    expect(types(sam)).toContain('built');
    expect(own(sam).bag).toEqual({});
    expect(types(sam)).not.toContain('coins');
  });

  it('passes presents and hugs, only between people who are close', () => {
    const { josh, sam, run } = valley(0.06, (w) => Object.assign(w.players.p1!, { bag: { cocoa: 3 }, coins: 50 }));
    josh.session.send({ type: 'give', to: sam.session.me, item: 'cocoa', count: 2 });
    josh.session.send({ type: 'give', to: sam.session.me, item: 'coins', count: 999 });
    josh.session.send({ type: 'hug', to: sam.session.me });
    run(0.4);
    expect(own(josh)).toMatchObject({ bag: { cocoa: 1 }, coins: 0 });
    expect(own(sam)).toMatchObject({ bag: { cocoa: 2 }, coins: 70 });
    expect(types(sam)).toEqual(expect.arrayContaining(['gift', 'hug']));
    sam.session.send({ type: 'steer', x: 1, y: 0.4 });
    run(3);
    josh.session.send({ type: 'give', to: sam.session.me, item: 'cocoa', count: 1 });
    run(0.4);
    expect(own(josh).bag).toEqual({ cocoa: 1 });
  });

  it('skips the night only when everyone is in bed', () => {
    const { josh, sam, run } = valley(0.06, (w) => void (w.clock = 21 * 60));
    // The tent is right behind the doorstep.
    for (const p of [josh, sam]) p.session.send({ type: 'steer', x: 0, y: -1 });
    run(0.3);
    for (const p of [josh, sam]) p.session.send({ type: 'steer', x: 0, y: 0 });
    josh.session.send({ type: 'sleep', until: 'morning' });
    run(1);
    expect(seen(sam, josh).abed).toBe('morning');
    expect(sam.session.world.clock).toBeLessThan(22 * 60);
    sam.session.send({ type: 'sleep', until: 'morning' });
    run(0.5);
    expect(types(josh)).toContain('slept');
    expect(sam.session.world.clock).toBeGreaterThan(30 * 60);
    expect(own(josh).abed).toBeNull();
  });

  it('thanks everyone who bopped a grump', () => {
    const { room, josh, sam, run } = valley();
    const live = room.world;
    const foe = makeFoe(live, 'grumpkin', own(josh).x + 10, own(josh).y + 14);
    foe.hp = 3;
    live.foes.push(foe);
    run(0.3);
    for (const p of [josh, sam]) {
      p.session.send({ type: 'act' });
      run(0.5);
    }
    expect(own(josh).shooed.grumpkin).toBe(1);
    expect(own(sam).shooed.grumpkin).toBe(1);
  });

  it('agrees with every phone on which grump is being aimed at', () => {
    const { room, josh, sam, run } = valley();
    room.world.foes = [];
    const foe = makeFoe(room.world, 'frostling', own(josh).x, own(josh).y + 28);
    room.world.foes.push(foe);
    run(0.3);
    josh.session.send({ type: 'act' });
    run(0.2);
    const copy = josh.session.world.foes.find((f) => f.id === foe.id)!;
    expect(Math.hypot(copy.x - own(josh).x, copy.y - own(josh).y)).toBeGreaterThan(FOE_REACH);
    expect(targetFor(josh.session.world, own(josh))).toEqual({ type: 'foe', id: foe.id });
    expect(targetFor(room.world, room.world.players[josh.session.me]!)).toEqual({ type: 'foe', id: foe.id });
    // Sam has not bopped it.
    expect(targetFor(sam.session.world, own(sam))).not.toEqual({ type: 'foe', id: foe.id });
  });

  it('lets a bird be befriended, and nobody else barge in', () => {
    const { room, josh, sam, run } = valley(0.1, (w) => Object.assign(w.players.p1!, { bag: { ginger: 30 }, dir: 'down' }));
    room.world.wild = [{ id: 900, kind: 'duck', x: own(josh).x, y: own(josh).y + 16, toX: 0, toY: 0, facing: 1, rest: 99, stay: 999, meeting: null }];
    run(0.4);
    josh.session.send({ type: 'act' });
    run(0.4);
    expect(josh.events.find((e) => e.type === 'open')).toMatchObject({ target: { type: 'bird', id: 900 } });
    expect(sam.session.world.wild.find((b) => b.id === 900)!.meeting).toBeTruthy();
    sam.session.send({ type: 'feedBird', bird: 900, fish: 'ginger', scares: 0 });
    josh.session.send({ type: 'feedBird', bird: 900, fish: 'ginger', scares: 0 });
    run(0.4);
    expect(own(josh).bag.ginger).toBe(29);
    expect(types(josh).some((t) => t === 'befriended' || t === 'birdLeft')).toBe(true);
    expect(sam.session.world.wild.some((b) => b.id === 900)).toBe(false);
  });

  it('lets go of a bird when whoever was meeting it leaves', () => {
    const { room, josh, sam } = valley();
    room.world.wild = [{ id: 901, kind: 'duck', x: own(josh).x + 40, y: own(josh).y, toX: 0, toY: 0, facing: 1, rest: 99, stay: 999, meeting: sam.session.me }];
    sam.cut();
    expect(room.world.wild[0]!.meeting).toBeNull();
  });

  it('knocks a player back on their own screen and sends them home worn out', () => {
    const { room, josh, run } = valley(0.1, (w) => Object.assign(w.players.p1!, { hearts: 1, x: center(75), y: center(66) }));
    run(3);
    const at = { ...own(josh) };
    const foe = makeFoe(room.world, 'grumpkin', at.x + 8, at.y);
    Object.assign(foe, { mode: 'lunge', t: 0.3 });
    room.world.foes = [foe];
    run(1);
    expect(types(josh)).toEqual(expect.arrayContaining(['hurt', 'fainted']));
    expect(own(josh).x).toBeCloseTo(DOORSTEP.x, -2);
    expect(own(josh).hearts).toBeGreaterThan(1);
  });

  it('comes back by itself after losing the line, with the fish landed meanwhile', () => {
    const { josh, sam, run, setOnline } = valley();
    setOnline(false);
    sam.cut();
    run(1);
    expect(sam.session.state).toBe('lost');
    expect(josh.session.world.players[sam.session.me]).toBeUndefined();
    sam.session.send({ type: 'landFish', fish: 'puff' });
    sam.session.send({ type: 'say', text: 'hold on' });
    setOnline(true);
    run(10);
    expect(sam.session.state).toBe('live');
    expect(own(sam)).toMatchObject({ name: 'Sam', bag: { puff: 1 } });
    expect(seen(josh, sam).name).toBe('Sam');
    expect(josh.session.said.map((r) => r.text)).toEqual(['hold on']);
  });

  it('gives way to the same person on another phone', () => {
    const { josh, sam, phone, run } = valley();
    const again = phone({ key: sam.key });
    run(0.6);
    expect(sam.bye).toBe('elsewhere');
    expect(again.session.state).toBe('live');
    expect(again.session.me).toBe(sam.session.me);
    expect(Object.keys(josh.session.world.players)).toHaveLength(2);
  });

  it('shows friends the names of your birds, and stores them', () => {
    const { room, josh, sam, run } = valley(0.06, (w) => Object.assign(w.players.p1!, { birds: { owl: 1, duck: 1 }, companion: 'duck' }));
    josh.session.send({ type: 'nameBird', bird: 'owl', name: 'Biscuit' });
    josh.session.send({ type: 'companion', bird: 'owl' });
    run(0.4);
    expect(own(josh)).toMatchObject({ birdNames: { owl: 'Biscuit' }, companion: 'owl' });
    expect(seen(sam, josh)).toMatchObject({ birdNames: { owl: 'Biscuit' }, companion: 'owl', birds: { owl: 1, duck: 1 } });
    expect(readFarm(JSON.parse(JSON.stringify(room.store())))!.world.players.p1!.birdNames).toEqual({ owl: 'Biscuit' });
  });

  it('remembers what was said for someone who was away', () => {
    const { room, josh, sam, phone, run } = valley();
    const say = (p: typeof josh, text: string) => {
      p.session.send({ type: 'say', text });
      run(0.3);
    };
    const texts = (p: typeof josh) => p.session.said.map((r) => `${r.name}: ${r.text}`);
    say(josh, 'hello');
    say(sam, 'hi!');
    expect(texts(josh)).toEqual(['Josh: hello', 'Sam: hi!']);
    expect(texts(sam)).toEqual(texts(josh));
    const read = sam.session.said.at(-1)!.at;

    const { key } = sam;
    sam.session.close();
    run(0.3);
    say(josh, 'dinner?');
    say(josh, 'I made soup');
    const back = phone({ key });
    run(0.6);
    expect(texts(back)).toEqual(['Josh: hello', 'Sam: hi!', 'Josh: dinner?', 'Josh: I made soup']);
    expect(createUnread(read).missed(back.session.said, back.session.me).map((r) => r.text)).toEqual(['dinner?', 'I made soup']);

    const stored = readFarm(JSON.parse(JSON.stringify(room.store())))!;
    expect(stored.said.map((r) => r.text)).toEqual(['hello', 'hi!', 'dinner?', 'I made soup']);
  });

  it('does not show a newcomer what was said before they came', () => {
    const { josh, phone, run } = valley();
    josh.session.send({ type: 'say', text: 'our secret' });
    run(0.3);
    const late = phone({ name: 'Late', look: 'sky' });
    run(0.6);
    expect(late.session.said).toEqual([]);
    josh.session.send({ type: 'say', text: 'welcome!' });
    run(0.3);
    expect(late.session.said.map((r) => r.text)).toEqual(['welcome!']);
  });

  it('forgets the oldest remarks, and never stamps two alike', () => {
    const { room, josh, run } = valley();
    for (let i = 0; i < MAX_SAID + 20; i++) {
      josh.session.send({ type: 'say', text: `n${i}` });
      if (i % 10 === 9) run(0.5);
    }
    run(0.3);
    const { said } = room.store();
    expect(said).toHaveLength(MAX_SAID);
    expect(said.at(-1)!.text).toBe(`n${MAX_SAID + 19}`);
    expect(new Set(said.map((r) => r.at)).size).toBe(MAX_SAID);
    expect(josh.session.said).toEqual(said);
  });

  it('opens a farm stored before there was a history', () => {
    const { room } = valley();
    const { said: _said, since: _since, ...old } = JSON.parse(JSON.stringify(room.store()));
    expect(readFarm(old)).toMatchObject({ said: [], since: {}, name: 'Josh' });
  });

  it('holds the Lantern Festival for everyone, also those who come later', () => {
    const { room, josh, sam, phone, run } = valley(0.06, (w) => {
      w.home.tier = 3;
      w.clock = 10 * 60;
      Object.assign(w.players.p1!, { quests: { festival: 'active' }, birds: { duck: 1, robin: 1, owl: 1, heron: 1 } });
    });
    expect(sam.session.world.lanterns).toBeNull();
    josh.session.send({ type: 'finishQuest', quest: 'festival' });
    run(0.5);
    for (const p of [josh, sam]) {
      expect(p.session.world.lanterns).toEqual(room.world.lanterns);
      expect(p.session.world.festival).toBe(true);
      expect(p.session.world.clock).toBeCloseTo(room.world.clock, -1);
      expect(p.events).toContainEqual({ type: 'questDone', quest: 'festival', player: josh.session.me });
    }
    const late = phone({ name: 'Wren', look: 'plum' });
    run(0.5);
    expect(late.session.world.lanterns).toEqual(room.world.lanterns);
    expect(readFarm(JSON.parse(JSON.stringify(room.store())))!.world.lanterns).toEqual(room.world.lanterns);
  });

  it('lights the lanterns once for a farm that held the festival before there were any', () => {
    const { room, josh, sam, run } = valley(0.06, (w) => {
      w.festival = true;
      w.clock = 10 * 60;
    });
    const coins = own(sam).coins;
    expect(lanternsOwed(sam.session.world)).toBe(true);
    sam.session.send({ type: 'lightLanterns' });
    run(0.5);
    expect(josh.events).toContainEqual({ type: 'lanternsLit', player: sam.session.me });
    expect(isNight(josh.session.world.clock)).toBe(true);
    const { lanterns } = josh.session.world;
    expect(lanterns).toEqual(room.world.lanterns);
    // Only the once, whatever a phone may ask.
    josh.session.send({ type: 'lightLanterns' });
    run(0.5);
    expect(room.world.lanterns).toEqual(lanterns);
    expect(own(sam)).toMatchObject({ coins, bag: {}, quests: {} });
  });

  it('shows everyone the same wish lanterns, without storing anything for them', () => {
    const { room, josh, sam, run } = valley(0.06, (w) => {
      w.festival = true;
      w.clock = 22 * 60;
      Object.assign(w.players.p1!, { x: 66 * 16, y: 45 * 16, dir: 'up' });
    });
    // Look up at the tree: where someone faces is not stored.
    josh.session.send({ type: 'steer', x: 0, y: -1 });
    run(0.2);
    josh.session.send({ type: 'steer', x: 0, y: 0 });
    run(0.5);
    room.takeChanged();
    josh.session.send({ type: 'act' });
    run(0.5);
    const wishes = (p: typeof josh) => p.events.filter((e) => e.type === 'wish');
    expect(wishes(josh)).toHaveLength(1);
    expect(wishes(sam)).toEqual(wishes(josh));
    expect(room.takeChanged()).toBe(false);
  });

  it('copes with a host from before the lanterns', () => {
    let on: Parameters<Parameters<typeof createOnlineSession>[0]['connect']>[0];
    const session = createOnlineSession({ hello: { key: 'k' }, joined: () => {}, ended: () => {}, connect: (line) => ((on = line), { send: () => {}, close: () => {} }) });
    const { room } = valley();
    let hi = '';
    room.receive({ send: (text) => void (hi ||= text), close: () => {} }, JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Wren', look: 'plum' }));
    const old = JSON.parse(hi);
    delete old.shared.lanterns;
    old.shared.festival = true;
    on!.open();
    on!.text(JSON.stringify(old));
    expect(session.state).toBe('live');
    expect(lanternsOwed(session.world)).toBe(false);
    session.send({ type: 'lightLanterns' });
    expect(session.world.lanterns!.until).toBeLessThan(session.world.clock);
  });

  it('keeps everyone and everything when stored, whoever is there', () => {
    const { room, sam, run } = valley();
    sam.session.send({ type: 'landFish', fish: 'ginger' });
    run(0.3);
    sam.cut();
    const farm = readFarm(JSON.parse(JSON.stringify(room.store()))) as FarmRecord;
    expect(farm.keys).toEqual({ 'key-josh': 'p1', [sam.key]: 'p2' });
    expect(farm.world.players.p2).toMatchObject({ name: 'Sam', bag: { ginger: 1 } });
    expect(farm.world.players.p1!.name).toBe('Josh');
  });

  it('turns away strangers, old versions, nonsense and a ninth guest', () => {
    const { room, phone, run } = valley();
    const replies: string[] = [];
    let closed = 0;
    const knock = (text: string) => room.receive({ send: (t) => replies.push(JSON.parse(t).why), close: () => closed++ }, text);
    knock(JSON.stringify({ t: 'hello', v: PROTOCOL, key: 'constructor' }));
    knock(JSON.stringify({ t: 'hello', v: 0, name: 'Old' }));
    knock('{');
    knock(JSON.stringify({ t: 'do', command: { type: 'build' } }));
    expect(replies).toEqual(['unknown', 'old', 'broken', 'broken']);
    expect(closed).toBe(4);
    for (let i = 0; i < 6; i++) phone({ name: `F${i}`, look: 'sky' });
    const ninth = phone({ name: 'Nine', look: 'sky' });
    run(0.6);
    expect(room.here).toBe(8);
    expect(ninth.bye).toBe('full');
  });

  it('needs little data', () => {
    const { josh, sam, run } = valley();
    const start = { sent: josh.sent, got: josh.got };
    josh.session.send({ type: 'steer', x: 1, y: 0.1 });
    sam.session.send({ type: 'steer', x: 1, y: 0 });
    run(20);
    const perSecond = (josh.got - start.got) / 20;
    expect((josh.sent - start.sent) / 20).toBeLessThanOrEqual(10.5);
    expect(perSecond).toBeLessThan(8000);
  });
});

describe('a seat on a shared farm', () => {
  const FRONT = { x: center(61), y: center(41), dir: 'up' as const };
  /** Puts someone somewhere, on the host and on their own phone alike. */
  const move = ({ room }: ReturnType<typeof valley>, p: { session: OnlineSession }, to: typeof FRONT) => {
    Object.assign(room.world.players[p.session.me]!, to);
    Object.assign(own(p), to);
  };
  /** Both in front of the bench in the square. */
  const square = (latency?: number) => {
    const all = valley(latency);
    move(all, all.josh, FRONT);
    move(all, all.sam, { ...FRONT, x: center(62) });
    all.run(0.5);
    return all;
  };
  const seats = (p: { session: OnlineSession }) => Object.fromEntries(Object.values(p.session.world.players).map((one) => [one.name, one.seat?.place ?? null]));
  const act = (p: { session: OnlineSession }) => p.session.send({ type: 'act' });
  const steer = (p: { session: OnlineSession }, x: number, y: number) => p.session.send({ type: 'steer', x, y });

  it('looks the same on both phones', () => {
    const { josh, sam, run } = square();
    act(josh);
    act(sam);
    run(0.5);
    expect(seats(josh)).toEqual({ Josh: 0, Sam: 1 });
    expect(seats(sam)).toEqual(seats(josh));
    for (const who of [josh, sam]) expect(seenAt(josh.session.world, seen(josh, who))).toEqual(seenAt(sam.session.world, seen(sam, who)));
  });

  it.each([0.02, 0.15, 0.3])('takes a double tap for one, with %s s to the host', (latency) => {
    const { josh, sam, run } = square(latency);
    act(josh);
    run(0.2);
    act(josh);
    run(1);
    for (const p of [josh, sam]) expect(seats(p).Josh).not.toBeNull();
    act(josh);
    run(1);
    for (const p of [josh, sam]) expect(seats(p).Josh).toBeNull();
  });

  it('gives the last place to one of two who tap at once', () => {
    const all = square(0.15);
    const { josh, sam, phone, run } = all;
    const third = phone({ name: 'Kit', look: 'sky' });
    run(0.8);
    act(josh);
    run(0.6);
    move(all, third, FRONT);
    run(0.6);
    act(sam);
    act(third);
    run(1);
    for (const p of [josh, sam, third]) expect(seats(p)).toEqual({ Josh: 0, Sam: 1, Kit: null });
  });

  it.each([['away', 0, 1], ['against the bench', 0, -1]])('is left on both phones by walking %s', (_label, x, y) => {
    const { josh, sam, run } = square();
    act(josh);
    run(0.5);
    steer(josh, x, y);
    run(1 / 60);
    expect(seats(josh).Josh).toBeNull();
    run(0.1);
    steer(josh, 0, 0);
    run(0.6);
    expect(seats(josh)).toEqual({ Josh: null, Sam: null });
    expect(seats(sam)).toEqual(seats(josh));
    expect(seen(sam, josh).y).toBeCloseTo(own(josh).y, -1);
  });

  it('is not kept by someone whose thumb never left the stick', () => {
    const { josh, sam, run } = square(0.15);
    act(josh);
    steer(josh, 0, 1);
    run(1);
    steer(josh, 0, 0);
    run(1);
    expect(seats(josh).Josh).toBeNull();
    expect(seats(sam).Josh).toBeNull();
    expect(own(josh).y).toBeGreaterThan(FRONT.y + 40);
  });

  it('is free again when the line drops, and they come back standing where they were', () => {
    const { josh, sam, run, setOnline } = square();
    act(josh);
    act(sam);
    run(0.5);
    setOnline(false);
    sam.cut();
    run(1);
    expect(seats(josh)).toEqual({ Josh: 0 });
    setOnline(true);
    run(10);
    expect(sam.session.state).toBe('live');
    expect(seats(sam)).toEqual({ Josh: 0, Sam: null });
    expect(seats(josh)).toEqual(seats(sam));
    expect(own(sam)).toMatchObject({ y: FRONT.y });
  });

  it('means nothing new in the rows of people who are not sitting', () => {
    const { room, josh, run } = square();
    const row = (id: string) => shareOf(room.world, () => false).players[id]!;
    expect(row('p1')).toHaveLength(8);
    act(josh);
    run(0.3);
    expect(row('p1').slice(8)).toEqual([{ x: 61, y: 40, place: 0 }]);
    expect(row('p2')).toHaveLength(8);
  });
});

describe('commands from the network', () => {
  it('are kept if well formed, without extras', () => {
    expect(readCommand({ type: 'sell', item: 'wood', count: 2, me: 'p2' })).toEqual({ type: 'sell', item: 'wood', count: 2 });
    expect(readCommand({ type: 'act' })).toEqual({ type: 'act' });
  });
  it.each([
    null, 'act', {}, { type: 'constructor' }, { type: 'buy', npc: 'toString', item: 'wood' }, { type: 'sell', item: 'gold', count: 1 },
    { type: 'sell', item: 'wood', count: 1.5 }, { type: 'steer', x: 'NaN', y: 0 }, { type: 'acceptQuest', quest: '__proto__' }, { type: 'say', text: 'x'.repeat(300) },
  ])('are dropped otherwise: %j', (raw) => expect(readCommand(raw)).toBeNull());
});
