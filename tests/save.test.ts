import { describe, expect, it } from 'vitest';
import { addPlayer, BAD_SAVE_KEY, defaultSave, OLD_SAVE_KEY, parseSave, SAVE_KEY } from '../src/state/save';
import { createSaveSlot } from '../src/state/saveSlot';
import { memoryStore } from './helpers';

const V1 = JSON.stringify({ version: 1, xp: 90, caught: { puff: 4, deer: 1 }, settings: { night: true, muted: true } });

describe('a save from the fishing-only game', () => {
  it('hands its XP, collection and fish to the new player, once', () => {
    const save = parseSave(V1)!;
    expect(save.settings.muted).toBe(true);
    const player = addPlayer(save, 'Josh', 'pine');
    expect(player).toMatchObject({ xp: 90, caught: { puff: 4, deer: 1 }, bag: { puff: 4, deer: 1 } });
    expect(save.past).toBeNull();
    // The fish in the bag are separate from the lifetime counts.
    player.bag.puff = 1;
    expect(player.caught.puff).toBe(4);
  });

  it('keeps a copy of the old save', () => {
    const store = memoryStore({ [SAVE_KEY]: V1 });
    createSaveSlot(store, 'a').claim();
    expect(store.getItem(OLD_SAVE_KEY)).toBe(V1);
  });

  it('still has the old progress if the page closes before a player is made', () => {
    const store = memoryStore({ [SAVE_KEY]: V1 });
    const slot = createSaveSlot(store, 'a');
    slot.write(slot.claim());
    expect(slot.claim().past).toEqual({ xp: 90, caught: { puff: 4, deer: 1 } });
  });
});

describe('a saved world', () => {
  it('round-trips everything that lasts', () => {
    const save = defaultSave(7);
    const p = addPlayer(save, 'Josh', 'berry');
    Object.assign(p, { coins: 55, xp: 130, tools: 1, birds: { owl: 2 }, companion: 'owl', bag: { wood: 3 }, hearts: 2, x: 500, y: 700 });
    p.quests = { firewood: 'done', roof: 'active' };
    p.tastes = { owl: ['tinsel'] };
    save.world.home = { tier: 2, placed: [{ item: 'rug', map: 'house', x: 2, y: 3 }] };
    save.world.nodes = { '3,4': { hits: 0, back: 900 } };
    save.world.clock = 1234;
    const back = parseSave(JSON.stringify(save))!;
    expect(back.me).toBe('p1');
    expect(back.world).toMatchObject({ clock: 1234, home: save.world.home, nodes: save.world.nodes });
    expect(back.world.players.p1).toEqual(p);
  });

  it('drops things the game does not know rather than the whole save', () => {
    const save = defaultSave();
    addPlayer(save, 'Josh', 'pine');
    const raw = JSON.parse(JSON.stringify(save));
    Object.assign(raw.world.players.p1, { bag: { wood: 2, moonrock: 9, stone: -4 }, companion: 'dodo', birds: { dodo: 1 }, coins: 'lots', x: null });
    raw.world.home.placed = [{ item: 'throne', map: 'house', x: 1, y: 1 }, { item: 'lamp', map: 'house', x: 2, y: 2 }];
    const back = parseSave(JSON.stringify(raw))!;
    expect(back.world.players.p1).toMatchObject({ bag: { wood: 2 }, companion: null, birds: {}, coins: 20 });
    expect(back.world.home.placed).toHaveLength(1);
  });

  it.each([['not JSON', '{oops'], ['null', 'null'], ['a list', '[]'], ['a newer version', '{"version":3}'], ['no world', '{"version":2}'], ['a broken version 1', '{"version":1,"xp":"10"}']])(
    'starts afresh but keeps a copy of %s',
    (_label, raw) => {
      const store = memoryStore({ [SAVE_KEY]: raw });
      expect(createSaveSlot(store, 'a').claim()).toEqual(defaultSave());
      expect(store.getItem(BAD_SAVE_KEY)).toBe(raw);
    },
  );
});
