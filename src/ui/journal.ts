import { birdShadow } from '../art/birds';
import { birdImage, itemImage, RARITY_COLOR } from '../art/things';
import { newCanvas } from '../art/sprite';
import { BIRD_IDS, BIRDS, favouriteOf, tasteFor, type BirdId, type Taste } from '../logic/birds';
import { collectionFor } from '../logic/collection';
import { TOOL_NAMES } from '../logic/crafting';
import { FISH, FISH_IDS, isFish, type Rarity } from '../logic/fish';
import { FURNITURE_IDS, heartsFrom, isFurniture, itemInfo, type FurnitureId, type ItemId } from '../logic/items';
import { levelFor } from '../logic/progress';
import { QUEST_IDS, questFor, questProgress, QUESTS } from '../logic/quests';
import { NPCS } from '../logic/townsfolk';
import { drawFish, FISH_HEIGHT, FISH_WIDTH } from '../scenes/fishSprites';
import { canvasPaint } from '../scenes/pixels';
import { myself, type Session } from '../session/session';
import type { Settings } from '../state/save';
import { questView } from '../world/act';
import { birdName } from '../world/state';
import { getMap, HOUSE_DOOR, T, TILE } from '../world/map';
import { button, h, picture } from './dom';
import type { Page } from './panel';

/** One line of a list: a picture, a name, some detail, and maybe buttons. */
export function row(image: HTMLCanvasElement | null, name: string, detail: (Node | string)[], buttons: HTMLButtonElement[] = [], rarity: Rarity | null = null): HTMLElement {
  const title = h('strong', '', name);
  if (rarity) {
    const tag = h('span', 'tag', rarity);
    tag.style.background = RARITY_COLOR[rarity];
    title.append(tag);
  }
  return h('div', 'item', image && h('div', 'thumb', picture(image)), h('div', 'grow', title, ...detail.map((d) => h('span', 'detail', d))), buttons.length > 0 && h('div', 'side', ...buttons));
}

const TASTE_TEXT: Record<Taste, string> = { loves: '♥♥ loves', likes: '♥ likes', fine: '· fine with', dislikes: '✗ dislikes' };

export function tasteText(taste: Taste): string {
  return TASTE_TEXT[taste];
}

const fishShadow = (() => {
  const made = new Map<string, HTMLCanvasElement>();
  return (id: (typeof FISH_IDS)[number]) => {
    let canvas = made.get(id);
    if (!canvas) {
      canvas = newCanvas(FISH_WIDTH, FISH_HEIGHT);
      drawFish(canvasPaint(canvas.getContext('2d')!), id, '#9c8466');
      made.set(id, canvas);
    }
    return canvas;
  };
})();

export const TABS = { quests: 0, bag: 1, birds: 2, fish: 3, map: 4, more: 5 } as const;

export interface JournalActions {
  settings(): Settings;
  change(settings: Partial<Settings>): void;
  place(item: FurnitureId): void;
  /** Takes a bird along instead of the one that is. */
  choose(bird: BirdId): void;
  nameBird(bird: BirdId): void;
  /** Whether this farm is one that lives online. */
  shared(): boolean;
  /** Whether furniture can be put down where the player is. */
  canPlace(): boolean;
}

export function journalPages(session: Session, on: JournalActions): Page[] {
  const me = () => myself(session);

  const quests = (): Node[] => {
    const view = questView(session.world, me());
    const active = QUEST_IDS.filter((id) => me().quests[id] === 'active');
    const done = QUEST_IDS.filter((id) => me().quests[id] === 'done').length;
    const waiting = Object.values(NPCS).filter((n) => questFor(n.id, me().quests, view)?.status === 'offer').map((n) => n.name);
    return [
      h('p', 'lead', `Level ${levelFor(me().xp)} · ${60 - (me().xp % 60)} XP to the next · ${done}/${QUEST_IDS.length} quests done`),
      ...active.map((id) => {
        const quest = QUESTS[id];
        const goals = questProgress(quest, view);
        const ready = goals.every((g) => g.have >= g.need);
        return row(null, quest.title, [...goals.map((g) => `${g.have >= g.need ? '✓' : '○'} ${g.text} ${g.have}/${g.need}`), ready ? `Ready! Go and see ${NPCS[quest.giver].name}.` : `For ${NPCS[quest.giver].name}`]);
      }),
      active.length === 0 && h('p', 'empty', 'Nothing on your list.'),
      waiting.length > 0 && h('p', 'lead', `Someone could use a hand: ${waiting.join(', ')}.`),
    ].filter((n): n is HTMLElement => n !== false);
  };

  const bag = (): Node[] => {
    const items = (Object.entries(me().bag) as [ItemId, number][]).sort(([a], [b]) => order(a) - order(b));
    return [
      h('p', 'lead', `${me().coins} coins · ${TOOL_NAMES[me().tools]}`),
      ...items.map(([id, count]) => {
        const info = itemInfo(id);
        const hearts = heartsFrom(id);
        const buttons = [];
        if (hearts > 0) buttons.push(button(`Eat +${hearts}♥`, () => session.send({ type: 'eat', item: id })));
        if (isFurniture(id) && on.canPlace()) buttons.push(button('Place', () => on.place(id)));
        return row(itemImage(id), `${info.name} ×${count}`, [info.about], buttons);
      }),
      items.length === 0 ? h('p', 'empty', 'Just lint. Try a tree, a bush or the pond.') : h('span', ''),
    ];
  };

  const birds = (): Node[] => {
    const found = BIRD_IDS.filter((id) => me().birds[id]).length;
    return [
      h('p', 'lead', `${found}/${BIRD_IDS.length} kinds befriended. Rarer birds run faster. The ones not with you are at home in your yard.`),
      ...BIRD_IDS.map((id: BirdId) => {
        const bird = BIRDS[id];
        const count = me().birds[id] ?? 0;
        const known = me().tastes[id] ?? [];
        const met = count > 0 || known.length > 0;
        const tastes = known.map((f) => `${tasteText(tasteFor(id, f))} ${FISH[f].name}`);
        if (count > 0 && !known.includes(favouriteOf(id))) tastes.unshift(`${tasteText('loves')} ${FISH[favouriteOf(id)].name}`);
        const where = `${bird.biomes.join(', ')}${bird.active === 'any' ? '' : ` · by ${bird.active}`}`;
        const chosen = me().companion === id;
        const buttons = count > 0 ? [button(chosen ? 'With you' : 'Choose', () => on.choose(id), { disabled: chosen }), button('Name', () => on.nameBird(id))] : [];
        return row(count > 0 ? birdImage(id) : birdShadow(id).image, count > 0 ? birdName(me(), id) : met ? bird.name : '???', [me().birdNames[id] && count > 0 ? bird.name : '', count > 0 ? `Rides at ${bird.speed}x · ${count} befriended` : `Seen around: ${where}`, ...tastes].filter(Boolean), buttons, bird.rarity);
      }),
    ];
  };

  const fish = (): Node[] => {
    const collection = collectionFor(me());
    return [
      h('p', 'lead', `${collection.found}/${collection.total} kinds caught`),
      ...collection.entries.map((e) => row(e.caught ? itemImage(e.id) : fishShadow(e.id), e.name, [e.caught ? `Caught ${e.count}` : 'Not caught yet', e.where], [], e.rarity)),
    ];
  };

  const more = (): Node[] => {
    const { muted, music } = on.settings();
    return [
      row(null, 'Sound', [muted ? 'Everything is quiet.' : 'Dings, bops and honks.'], [button(muted ? 'Turn on' : 'Mute', () => on.change({ muted: !muted }))]),
      row(null, 'Music', ['A little tune that makes itself up.'], [button(music ? 'Turn off' : 'Turn on', () => on.change({ music: !music }))]),
      row(null, 'On a phone', ['Drag anywhere to walk. Tap, or use the big button, to do things. Hold the button to keep going.']),
      row(null, 'On a keyboard', ['WASD or arrows to walk, Space to do things, R to ride, J for this journal, M for the map, B to decorate, F for friends, T to talk to them.']),
      row(null, 'Your farm', [on.shared() ? 'Kept online as you go, for everyone who lives here.' : 'Saved on this device as you go.']),
    ];
  };

  return [
    { tab: 'Quests', render: quests },
    { tab: 'Bag', render: bag },
    { tab: 'Birds', render: birds },
    { tab: 'Fish', render: fish },
    { tab: 'Map', render: () => map(session) },
    { tab: 'More', render: more },
  ];
}

/** Fish first, then materials and food, then furniture. */
function order(id: ItemId): number {
  if (isFish(id)) return FISH_IDS.indexOf(id);
  if (isFurniture(id)) return 200 + FURNITURE_IDS.indexOf(id);
  return 100 + itemInfo(id).value;
}

const MAP_COLORS: Record<number, string> = {
  [T.grass]: '#96d080', [T.forest]: '#6cab69', [T.snow]: '#eff5fc', [T.path]: '#e5c191', [T.cobble]: '#cfc3c4', [T.sand]: '#f5e3b5', [T.water]: '#4c9fdb', [T.plank]: '#bd8653',
};
const PLACES = [['Home', 22, 34], ['Mistletoe Hollow', 65, 29], ['Frostwood', 76, 12], ['Frost lake', 50, 6], ['Whispering Wood', 82, 66], ['Quarry', 91, 28], ['Big Grump', 17, 6], ['Shore', 52, 79]] as const;
let mapImage: HTMLCanvasElement | null = null;

function map(session: Session): Node[] {
  const valley = getMap('valley', session.world.home.tier);
  const scale = 3;
  if (!mapImage) {
    mapImage = newCanvas(valley.w * scale, valley.h * scale);
    const p = canvasPaint(mapImage.getContext('2d')!);
    for (let y = 0; y < valley.h; y++) for (let x = 0; x < valley.w; x++) p(x * scale, y * scale, scale, scale, MAP_COLORS[valley.tiles[y * valley.w + x]!] ?? '#1d2150');
    for (const n of valley.nodes) p(n.x * scale, n.y * scale, 2, 2, n.kind === 'rock' ? '#8b8799' : n.kind === 'crystal' ? '#5b93d8' : n.kind === 'frostpine' ? '#4a8d92' : '#4f8a52');
    for (const prop of valley.props) {
      if (prop.w >= 5) {
        p(prop.x * scale, prop.y * scale, prop.w * scale, prop.h * scale, '#6b4226');
        p(prop.x * scale + 1, prop.y * scale + 1, prop.w * scale - 2, prop.h * scale - 2, '#c4574f');
      } else if (prop.kind.startsWith('wild')) p(prop.x * scale, prop.y * scale, 2, 2, '#4f8a52');
    }
  }
  const canvas = picture(mapImage, 'map');
  const p = canvasPaint(canvas.getContext('2d')!);
  p(HOUSE_DOOR.x * scale - 5, (HOUSE_DOOR.y - 4) * scale, 12, 9, '#6b4226');
  p(HOUSE_DOOR.x * scale - 4, (HOUSE_DOOR.y - 4) * scale + 1, 10, 7, '#ffd166');
  const me = myself(session);
  const view = questView(session.world, me);
  const frame = h('div', 'mapframe', canvas);
  const pin = (text: string, x: number, y: number, className: string) => {
    const label = h('span', className, text);
    label.style.left = `${((x + 0.5) / valley.w) * 100}%`;
    label.style.top = `${((y + 0.5) / valley.h) * 100}%`;
    frame.append(label);
  };
  for (const [name, x, y] of PLACES) pin(name, x, y, 'place');
  for (const npc of valley.npcs) {
    const quest = questFor(npc.id, me.quests, view);
    if (quest && quest.status !== 'active') pin(quest.status === 'ready' ? '✓' : '!', npc.x, npc.y, quest.status === 'ready' ? 'pin ready' : 'pin');
  }
  const [x, y] = me.map === 'house' ? [HOUSE_DOOR.x, HOUSE_DOOR.y] : [me.x / TILE, me.y / TILE];
  pin('', x - 0.5, y - 0.5, 'you');
  return [frame, h('p', 'lead', '! has a favour to ask · ✓ is ready for you')];
}
