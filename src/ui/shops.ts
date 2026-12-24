import { homeSprite } from '../art/buildings';
import { birdImage, itemImage } from '../art/things';
import { befriendChance, BIRDS, tasteFor, type BirdId } from '../logic/birds';
import { HOME_TIERS, RECIPES, TOOL_COSTS, TOOL_NAMES, type Cost, type Station } from '../logic/crafting';
import { FISH, FISH_IDS, type FishId } from '../logic/fish';
import { countOf, hasAll, itemInfo, type Bag, type ItemId } from '../logic/items';
import { buyPrice, NPCS, type NpcId } from '../logic/townsfolk';
import { myself, type Session } from '../session/session';
import { button, h, picture } from './dom';
import { row, tasteText } from './journal';
import type { Page } from './panel';

/** "12/20 Wood" chips, red until there is enough. */
function costChips(bag: Bag, coins: number, cost: Cost): HTMLElement {
  const chip = (image: HTMLCanvasElement | null, have: number, need: number, name: string) =>
    h('span', have >= need ? 'chip ok' : 'chip', image && picture(image), `${Math.min(have, need)}/${need} ${name}`);
  return h('div', 'chips',
    ...(Object.entries(cost.items) as [ItemId, number][]).map(([id, need]) => chip(itemImage(id), countOf(bag, id), need, itemInfo(id).name)),
    cost.coins > 0 && chip(null, coins, cost.coins, 'coins'),
  );
}

const affordable = (session: Session, cost: Cost) => myself(session).coins >= cost.coins && hasAll(myself(session).bag, cost.items);

function recipes(session: Session, station: Station): Node[] {
  return RECIPES.filter((r) => r.station === station).map((r) => {
    const cost = { items: r.needs, coins: 0 };
    const info = itemInfo(r.makes);
    return row(itemImage(r.makes), r.count > 1 ? `${info.name} ×${r.count}` : info.name, [info.about, costChips(myself(session).bag, 0, cost)], [
      button('Make', () => session.send({ type: 'craft', recipe: r.id }), { disabled: !affordable(session, cost) }),
    ]);
  });
}

export function benchPages(session: Session): Page[] {
  const home = (): Node[] => {
    const { tier } = session.world.home;
    const now = HOME_TIERS[tier]!;
    const next = HOME_TIERS[tier + 1];
    if (!next) return [h('div', 'house', picture(homeSprite(tier).image)), h('p', 'lead', `Your ${now.name.toLowerCase()} is finished. ${now.about}`)];
    return [
      h('div', 'house', picture(homeSprite(tier + 1).image)),
      h('p', 'lead', h('strong', '', next.name), ` ${next.about}`),
      costChips(myself(session).bag, myself(session).coins, next.cost),
      h('div', 'row', button(tier === 0 ? 'Build it!' : 'Upgrade!', () => session.send({ type: 'build' }), { disabled: !affordable(session, next.cost) })),
      h('p', 'empty', `You live in: ${now.name.toLowerCase()}`),
    ];
  };
  return [{ tab: 'Home', render: home }, { tab: 'Furniture', render: () => recipes(session, 'bench') }];
}

export function stovePages(session: Session): Page[] {
  return [{ tab: 'Cook', render: () => recipes(session, 'stove') }];
}

export function shopPages(session: Session, npc: NpcId): Page[] {
  const shop = NPCS[npc].shop!;
  const coins = () => h('p', 'lead', `You have ${myself(session).coins} coins.`);
  const buy = (): Node[] => [
    coins(),
    ...shop.stock.map((id) => {
      const info = itemInfo(id);
      return row(itemImage(id), info.name, [info.about], [button(`${buyPrice(id)} coins`, () => session.send({ type: 'buy', npc, item: id }), { disabled: myself(session).coins < buyPrice(id) })]);
    }),
  ];
  const sell = (): Node[] => {
    const items = Object.entries(myself(session).bag) as [ItemId, number][];
    return [
      coins(),
      ...items.map(([id, count]) => {
        const { name, value } = itemInfo(id);
        const buttons = [button(`Sell 1 · ${value}`, () => session.send({ type: 'sell', item: id, count: 1 }))];
        if (count > 1) buttons.push(button(`All · ${value * count}`, () => session.send({ type: 'sell', item: id, count })));
        return row(itemImage(id), `${name} ×${count}`, [], buttons);
      }),
      ...(items.length === 0 ? [h('p', 'empty', 'Nothing to sell.')] : []),
    ];
  };
  const tools = (): Node[] => {
    const { tools: level, bag, coins: purse } = myself(session);
    const cost = TOOL_COSTS[level + 1];
    if (!cost) return [h('p', 'lead', `${TOOL_NAMES[level]}. There are none finer.`)];
    return [
      h('p', 'lead', `You carry: ${TOOL_NAMES[level]}.`),
      row(null, TOOL_NAMES[level + 1]!, ['Fewer swings for trees, rocks and grumps.', costChips(bag, purse, cost)], [
        button('Upgrade', () => session.send({ type: 'upgradeTools' }), { disabled: !affordable(session, cost) }),
      ]),
    ];
  };
  return [...(shop.upgradesTools ? [{ tab: 'Tools', render: tools }] : []), { tab: 'Buy', render: buy }, { tab: 'Sell', render: sell }];
}

/** Which fish to offer a bird, with its chances once you know its tastes. */
export function offerPages(session: Session, kind: BirdId, choose: (fish: FishId) => void): Page[] {
  return [{
    tab: 'Offer',
    render: () => {
      const me = myself(session);
      const bird = BIRDS[kind];
      const meals = me.meals[kind] ?? 0;
      const fish = FISH_IDS.filter((id) => countOf(me.bag, id) > 0);
      return [
        row(birdImage(kind), bird.name, [bird.about, meals > 0 ? `It remembers you: +${meals * 8}% chance.` : 'You have not met before.'], [], bird.rarity),
        ...fish.map((id) => {
          const known = me.tastes[kind]?.includes(id) ?? false;
          const detail = known ? `${tasteText(tasteFor(kind, id))} this · ${Math.round(befriendChance(kind, id, 0, meals) * 100)}% chance` : 'Who knows if it likes this?';
          return row(itemImage(id), `${FISH[id].name} ×${countOf(me.bag, id)}`, [detail], [button('Offer', () => choose(id))]);
        }),
        ...(fish.length === 0 ? [h('p', 'empty', 'You have no fish to offer. Catch some first: any shore will do.')] : []),
      ];
    },
  }];
}
