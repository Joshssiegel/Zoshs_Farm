import { describe, expect, it } from 'vitest';
import type { ItemId } from '../src/logic/items';
import { createRoom, foundFarm, MAX_MEMBERS, readFarm, type Link, type Room } from '../src/server/room';
import { createOnlineSession, type OnlineSession } from '../src/session/online';
import { createLocalSession, myself } from '../src/session/session';
import type { Goodbye } from '../src/session/wire';
import { addPlayer, defaultSave, parseSave } from '../src/state/save';
import { readCommand } from '../src/world/commands';
import { leaveNote, letterFor, MAX_NOTE, noPost, WELCOME } from '../src/world/mail';
import { center, createPlayer, type WorldEvent } from '../src/world/state';
import { targetFor } from '../src/world/targets';

const DELAY = 0.05;

interface Phone {
  session: OnlineSession;
  key: string;
  /** Everything the host has told it, as text. */
  heard: string;
  events: WorldEvent[];
  bye: Goodbye | null;
  cut(): void;
}

/** A host that can crash, and phones whose lines can drop. `old` hosts know nothing of post. */
function farm() {
  const save = defaultSave(5);
  addPlayer(save, 'Zosh', 'pine');
  save.world.players.p1!.bag = { cocoa: 2 };
  let stored = JSON.stringify(foundFarm(JSON.parse(JSON.stringify(save)), 'key-zosh'));
  let keys = 0;
  let time = 0;
  let sinceSave = 0;
  let old = false;
  let queue: { at: number; run(): void }[] = [];
  const later = (run: () => void) => void queue.push({ at: time + DELAY, run });
  const drops = new Set<() => void>();
  let room: Room;
  const open = () => {
    room = createRoom(readFarm(JSON.parse(stored))!, () => `key${++keys}`, () => time * 1000, () => void (stored = JSON.stringify(room.store())));
  };
  open();

  const phones: Phone[] = [];
  const phone = (hello: Parameters<typeof createOnlineSession>[0]['hello']): Phone => {
    const p: Phone = { key: '', heard: '', events: [], bye: null, cut: () => {}, session: null as unknown as OnlineSession };
    p.session = createOnlineSession({
      hello,
      now: () => time * 1000,
      joined: (info) => void (p.key = info.key),
      ended: (why) => void (p.bye = why),
      connect(on) {
        const mine = room;
        let up = true;
        const link: Link = {
          send: (text) => {
            if (old) {
              const { mail: _mail, ...rest } = JSON.parse(text);
              text = JSON.stringify(rest);
            }
            later(() => {
              if (!up) return;
              p.heard += text;
              on.text(text);
            });
          },
          close: () => later(() => drop()),
        };
        const drop = () => {
          if (!up) return;
          up = false;
          drops.delete(drop);
          mine.leave(link);
          on.closed();
        };
        p.cut = drop;
        drops.add(drop);
        later(() => up && on.open());
        return {
          send: (text) => later(() => {
            if (up && !(old && /"(leaveNote|takeNote)"/.test(text))) mine.receive(link, text);
          }),
          close: () => {
            if (!up) return;
            up = false;
            drops.delete(drop);
            later(() => mine.leave(link));
          },
        };
      },
    });
    phones.push(p);
    return p;
  };

  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      time += 1 / 60;
      const due = queue.filter((m) => m.at <= time);
      queue = queue.filter((m) => m.at > time);
      for (const m of due) m.run();
      if (i % 3 === 0) room.tick(0.05);
      // As the real host does.
      if ((sinceSave += 1 / 60) > 5) {
        sinceSave = 0;
        stored = JSON.stringify(room.store());
      }
      for (const p of phones) p.events.push(...p.session.tick(1 / 60));
    }
  };
  const all = {
    phone,
    run,
    get room() {
      return room;
    },
    /** The host stops dead and starts again from what it had last stored. */
    crash() {
      const lost = [...drops];
      open();
      for (const drop of lost) drop();
    },
    /** Swaps the host for one from before there was post, or back. */
    makeOld(on: boolean) {
      old = on;
      for (const drop of [...drops]) drop();
    },
  };
  const zosh = phone({ key: 'key-zosh' });
  const sam = phone({ name: 'Sam', look: 'berry' });
  run(0.5);
  return Object.assign(all, { zosh, sam });
}

let made = 0;
const leave = (from: Phone, to: Phone, text: string, item: ItemId | null = null, id = `n${++made}`) => from.session.send({ type: 'leaveNote', to: to.session.me, id, text, item });
const read = (p: Phone) => p.session.send({ type: 'takeNote', id: letterFor(myself(p.session))!.id });
const mail = (p: Phone) => myself(p.session).mail!;
const texts = (p: Phone) => mail(p).letters.map((l) => l.text);
const cocoa = (p: Phone) => myself(p.session).bag.cocoa ?? 0;
const news = (p: Phone) => p.events.filter((e) => e.type === 'noteLeft' || e.type === 'noteRefused').map((e) => e.type);

describe('a note on a shared farm', () => {
  it('waits for someone who is away, with what was tucked in', () => {
    const { zosh, sam, phone, run } = farm();
    const { key } = sam;
    sam.session.close();
    run(0.3);
    expect(mail(zosh).mates).toEqual([{ id: 'p2', name: 'Sam', look: 'berry', waiting: false }]);
    leave(zosh, sam, '  soup is\n on the stove ', 'cocoa');
    run(0.3);
    expect(news(zosh)).toEqual(['noteLeft']);
    expect(cocoa(zosh)).toBe(1);
    expect(mail(zosh).mates[0]!.waiting).toBe(true);
    expect(letterFor(myself(zosh.session))).toBeNull();

    const back = phone({ key });
    run(0.5);
    expect(letterFor(myself(back.session))).toMatchObject({ from: 'p1', name: 'Zosh', text: 'soup is on the stove', item: 'cocoa' });
    expect(cocoa(back)).toBe(0);
    read(back);
    expect(letterFor(myself(back.session))).toBeNull();
    run(0.3);
    expect(cocoa(back)).toBe(1);
    expect(mail(back).letters).toEqual([]);
    expect(mail(zosh).mates[0]!.waiting).toBe(false);
  });

  it('reaches someone who is on the farm already, and both can write at once', () => {
    const { zosh, sam, run } = farm();
    leave(zosh, sam, 'hello you');
    leave(sam, zosh, 'no, hello YOU');
    run(0.3);
    expect(texts(sam)).toEqual(['hello you']);
    expect(texts(zosh)).toEqual(['no, hello YOU']);
    read(sam);
    run(0.3);
    expect(texts(sam)).toEqual([]);
    expect(texts(zosh)).toEqual(['no, hello YOU']);
  });

  it('is told to nobody but the one it is for', () => {
    const { zosh, sam, phone, run } = farm();
    const kit = phone({ name: 'Kit', look: 'sky' });
    run(0.5);
    leave(zosh, sam, 'a secret', 'cocoa', 'secretid');
    run(0.5);
    expect(sam.heard).toContain('a secret');
    for (const p of [kit, zosh]) expect(p.heard).not.toContain('a secret');
    expect(kit.heard).not.toContain('secretid');
    expect(mail(kit)).toEqual({ letters: [], mates: [expect.objectContaining({ name: 'Zosh', waiting: false }), expect.objectContaining({ name: 'Sam', waiting: false })] });
    kit.session.send({ type: 'takeNote', id: 'secretid' });
    run(0.3);
    expect(cocoa(kit)).toBe(0);
    expect(texts(sam)).toEqual(['a secret']);
  });

  it('is refused, with the bag untouched, if it cannot be left', () => {
    const { room, zosh, sam, run } = farm();
    const refused = (to: string, text: string, item: ItemId | null) => {
      zosh.session.send({ type: 'leaveNote', to, id: `r${++made}`, text, item });
      run(0.3);
      return news(zosh).at(-1);
    };
    expect(refused('p2', ' \n ', 'cocoa')).toBe('noteRefused');
    expect(refused('p1', 'me', 'cocoa')).toBe('noteRefused');
    expect(refused('p9', 'who', 'cocoa')).toBe('noteRefused');
    expect(refused('constructor', 'who', 'cocoa')).toBe('noteRefused');
    expect(refused('p2', 'no such thing', 'stew')).toBe('noteRefused');
    expect(refused('p2', 'the first', null)).toBe('noteLeft');
    expect(refused('p2', 'the second', 'cocoa')).toBe('noteRefused');
    expect(texts(sam)).toEqual(['the first']);
    expect(cocoa(zosh)).toBe(2);
    expect(room.store().post.notes).toHaveLength(1);
  });

  it('is cut to one line', () => {
    const { zosh, sam, run } = farm();
    leave(zosh, sam, 'x'.repeat(150));
    run(0.3);
    expect(texts(sam)).toEqual(['x'.repeat(MAX_NOTE)]);
  });

  const moments = Array.from({ length: 24 }, (_, i) => i / 60);
  const faults = [
    ['the writer’s line drops', (f: ReturnType<typeof farm>) => f.zosh.cut()],
    ['the reader’s line drops', (f: ReturnType<typeof farm>) => f.sam.cut()],
    ['the host crashes', (f: ReturnType<typeof farm>) => f.crash()],
  ] as const;

  it.each(faults)('is neither lost nor doubled when %s, at any moment', (_label, fault) => {
    for (const moment of moments) {
      const f = farm();
      f.run(6);
      leave(f.zosh, f.sam, 'once', 'cocoa');
      f.run(moment);
      fault(f);
      f.run(12);
      expect([moment, news(f.zosh).at(-1), texts(f.sam), cocoa(f.zosh), cocoa(f.sam)]).toEqual([moment, 'noteLeft', ['once'], 1, 0]);
      read(f.sam);
      f.run(moment);
      fault(f);
      expect(letterFor(myself(f.sam.session))).toBeNull();
      f.run(12);
      expect([moment, texts(f.sam), cocoa(f.zosh), cocoa(f.sam)]).toEqual([moment, [], 1, 1]);
      // Nothing is still on its way.
      f.crash();
      f.run(12);
      expect([moment, texts(f.sam), cocoa(f.zosh), cocoa(f.sam)]).toEqual([moment, [], 1, 1]);
    }
  });

  it('is not left again if it was read before its writer heard back', () => {
    const { zosh, sam, run } = farm();
    leave(zosh, sam, 'once', 'cocoa');
    run(0.06);
    zosh.cut();
    run(0.15);
    read(sam);
    run(12);
    expect(news(zosh)).toEqual(['noteLeft']);
    expect(texts(sam)).toEqual([]);
    expect([cocoa(zosh), cocoa(sam)]).toEqual([1, 1]);
  });

  it('is left when the line is back, if it was written without one', () => {
    const { zosh, sam, run } = farm();
    zosh.cut();
    leave(zosh, sam, 'late', 'cocoa');
    run(12);
    expect(texts(sam)).toEqual(['late']);
    expect(cocoa(zosh)).toBe(1);
  });

  it('is not offered by an older host, and never costs an item there', () => {
    const f = farm();
    f.zosh.cut();
    leave(f.zosh, f.sam, 'hello?', 'cocoa');
    f.makeOld(true);
    f.run(12);
    expect(f.zosh.session.state).toBe('live');
    expect(news(f.zosh)).toEqual(['noteRefused']);
    expect(cocoa(f.zosh)).toBe(2);
    expect(myself(f.zosh.session).mail).toBeNull();
    Object.assign(myself(f.zosh.session), { x: center(26), y: center(43), dir: 'up' });
    expect(targetFor(f.zosh.session.world, myself(f.zosh.session))?.type).not.toBe('mailbox');
    expect(letterFor(myself(f.zosh.session))).toBeNull();
    f.makeOld(false);
    f.run(12);
    expect(f.room.store().post.notes).toEqual([]);
    expect(mail(f.zosh).mates).toHaveLength(1);
  });

  it('belongs to people, not to names, should one ever change', () => {
    const { room, zosh, sam, run } = farm();
    leave(zosh, sam, 'still yours', 'cocoa');
    run(0.3);
    room.world.players.p1!.name = 'Zed';
    room.world.players.p2!.name = 'Sammy';
    run(0.3);
    expect(mail(zosh).mates).toEqual([expect.objectContaining({ name: 'Sammy', waiting: true })]);
    leave(zosh, sam, 'a second');
    run(0.3);
    expect(news(zosh)).toEqual(['noteLeft', 'noteRefused']);
    expect(texts(sam)).toEqual(['still yours']);
    read(sam);
    run(0.3);
    expect(cocoa(sam)).toBe(1);
  });

  it('cannot flood the farm: a full one with every note waiting still fits in storage', () => {
    // The worst there is: a control character takes six in JSON.
    const members = Object.fromEntries(Array.from({ length: MAX_MEMBERS }, (_, i) => [`p${i + 1}`, createPlayer(`p${i + 1}`, '\u0001'.repeat(12), 'pine')]));
    const post = noPost();
    for (let round = 0; round < 10; round++) {
      for (const from of Object.values(members)) for (const to of Object.keys(members)) leaveNote(post, members, from, { to, id: `${round}${from.id}${to}`.padEnd(40, 'x'), text: '\u0001'.repeat(200), item: null });
    }
    expect(post.notes).toHaveLength(MAX_MEMBERS * (MAX_MEMBERS - 1));
    // One stored value may be 2 MB.
    expect(JSON.stringify(post).length).toBeLessThan(1_000_000);
  });

  it('survives storage, and farms from before there was post still open', () => {
    const { room, zosh, sam, run } = farm();
    leave(zosh, sam, 'keep me', 'cocoa');
    run(0.3);
    const raw = JSON.parse(JSON.stringify(room.store()));
    expect(readFarm(raw)!.post).toEqual(room.store().post);
    expect(raw.world.players.p2.mail).toBeUndefined();
    raw.post.notes.push({ id: 'x', from: 'p1', to: 'p7', name: 'Zosh', text: 'to nobody' }, 'junk', { ...raw.post.notes[0], id: 'y', from: 'p2', to: 'p1', item: 'moonrock' });
    expect(readFarm(raw)!.post.notes.map((n) => [n.id, n.item])).toEqual([[raw.post.notes[0].id, 'cocoa'], ['y', undefined]]);
    const { post: _post, ...old } = raw;
    expect(readFarm(old)!.post).toEqual({ notes: [], left: {} });
  });
});

describe('the mailbox on a farm of your own', () => {
  it('holds one letter from Maple, for old saves too, until it is read', () => {
    const save = defaultSave(3);
    addPlayer(save, 'Zosh', 'pine');
    const session = createLocalSession(save.world, 'p1');
    session.world.foes = [];
    Object.assign(myself(session), { x: center(26), y: center(43), dir: 'up' });
    expect(letterFor(myself(session))).toBe(WELCOME);
    session.send({ type: 'act' });
    expect(session.tick(0.02)).toContainEqual({ player: 'p1', type: 'open', target: { type: 'mailbox' } });
    expect(letterFor(parseSave(JSON.stringify(save))!.world.players.p1!)).toBe(WELCOME);
    session.send({ type: 'takeNote', id: WELCOME.id });
    session.tick(0.02);
    expect(letterFor(myself(session))).toBeNull();
    expect(letterFor(parseSave(JSON.stringify(save))!.world.players.p1!)).toBeNull();
  });

  it('takes no notes', () => {
    const save = defaultSave(3);
    addPlayer(save, 'Zosh', 'pine').bag = { cocoa: 1 };
    const session = createLocalSession(save.world, 'p1');
    session.send({ type: 'leaveNote', to: 'p1', id: 'a', text: 'hi', item: 'cocoa' });
    session.tick(0.02);
    expect(myself(session).bag).toEqual({ cocoa: 1 });
  });
});

describe('mail from the network', () => {
  it('is checked', () => {
    const note = { type: 'leaveNote', to: 'p2', id: 'abc1', text: 'hi', item: null };
    expect(readCommand(note)).toEqual(note);
    expect(readCommand({ ...note, item: 'cocoa' })).toEqual({ ...note, item: 'cocoa' });
    for (const bad of [{ item: 'coins' }, { item: undefined }, { id: '' }, { id: 'x'.repeat(41) }, { id: 'a b' }, { to: 2 }, { text: 'x'.repeat(201) }]) expect(readCommand({ ...note, ...bad })).toBeNull();
  });
});
