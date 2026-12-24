import { BIRDS, type BirdId } from './birds';
import type { Rarity } from './fish';
import { HOME_TIERS } from './crafting';
import { countOf, itemInfo, type Bag, type ItemId } from './items';
import type { NpcId } from './townsfolk';

export type FoeId = 'grumpkin' | 'gloomcap' | 'frostling' | 'bigGrump';
export type QuestId =
  | 'firewood' | 'roof' | 'freshCatch' | 'feathered' | 'grumpkins' | 'cocoa' | 'tools'
  | 'soft' | 'cottage' | 'rare' | 'bigGrump' | 'festival';

type Goal =
  /** Handed over when the quest is finished. */
  | { type: 'bring'; items: Bag }
  | { type: 'home'; tier: number }
  | { type: 'shoo'; foe: FoeId; count: number }
  | { type: 'birds'; count: number; rarity?: readonly Rarity[] };

export interface QuestDef {
  id: QuestId;
  giver: NpcId;
  title: string;
  /** Quests to finish first. */
  after: readonly QuestId[];
  goals: readonly Goal[];
  ask: string;
  thanks: string;
  reward: { coins: number; items: Bag };
}

/** What a quest can look at. */
export interface QuestView {
  bag: Bag;
  homeTier: number;
  shooed: Partial<Record<FoeId, number>>;
  birds: Partial<Record<BirdId, number>>;
}

export const FOE_NAMES: Readonly<Record<FoeId, string>> = {
  grumpkin: 'Grumpkin', gloomcap: 'Gloomcap', frostling: 'Frostling', bigGrump: 'Big Grump',
};

export const QUESTS: Readonly<Record<QuestId, QuestDef>> = {
  firewood: {
    id: 'firewood', giver: 'maple', title: 'Settling in', after: [],
    goals: [{ type: 'bring', items: { wood: 10 } }],
    ask: 'New neighbours bring wood for the town fire. Tradition! Could you gather ten pieces? Any tree will do.',
    thanks: 'Splendid! The fire will roar tonight. A lantern for your plot, and a little something to start you off.',
    reward: { coins: 40, items: { lantern: 1, cocoa: 2 } },
  },
  roof: {
    id: 'roof', giver: 'maple', title: 'A roof overhead', after: ['firewood'],
    goals: [{ type: 'home', tier: 1 }],
    ask: 'That tent will not do in winter. Take wood and stone to the workbench by your tent and build a cabin.',
    thanks: 'Look at that, a proper home! Every home needs a rug.',
    reward: { coins: 80, items: { rug: 1, chair: 1 } },
  },
  freshCatch: {
    id: 'freshCatch', giver: 'pearl', title: 'Fresh catch', after: [],
    goals: [{ type: 'bring', items: { puff: 2 } }],
    ask: 'My stall is empty! Bring me two Humbug Puffers from the pond by your place, would you?',
    thanks: 'Beauties, both. Have a fishbowl. The fish inside is a volunteer.',
    reward: { coins: 45, items: { fishbowl: 1 } },
  },
  feathered: {
    id: 'feathered', giver: 'wren', title: 'A feathered friend', after: [],
    goals: [{ type: 'birds', count: 1 }],
    ask: 'Want to get about faster? Find a wild bird, offer it a fish it likes, and be gentle. Robins love Gingersnap Carp from the river.',
    thanks: 'It likes you! Birds never lie about that. Here, a perch for indoors.',
    reward: { coins: 40, items: { perch: 1, ginger: 2 } },
  },
  grumpkins: {
    id: 'grumpkins', giver: 'pip', title: 'Grumpkin trouble', after: [],
    goals: [{ type: 'shoo', foe: 'grumpkin', count: 5 }],
    ask: 'Grumpkins took my ball! They are in the woods, south-east. Can you bop five of them? Bopping cheers them up.',
    thanks: 'You got it back! It is a bit chewed. Have my emergency gingerbread.',
    reward: { coins: 60, items: { gingerbread: 3 } },
  },
  cocoa: {
    id: 'cocoa', giver: 'nana', title: 'Cocoa weather', after: [],
    goals: [{ type: 'bring', items: { berry: 8 } }],
    ask: 'The secret to my cocoa is snowberries. Shh. Fetch me eight from the bushes?',
    thanks: 'Lovely and ripe. Drink up, and take some home.',
    reward: { coins: 30, items: { cocoa: 4 } },
  },
  tools: {
    id: 'tools', giver: 'flint', title: 'Stone cold', after: [],
    goals: [{ type: 'bring', items: { stone: 12 } }],
    ask: 'My forge needs relining. Twelve stone should do it. The quarry is just east of town.',
    thanks: 'Solid work. Put this towards some better tools.',
    reward: { coins: 90, items: {} },
  },
  soft: {
    id: 'soft', giver: 'bram', title: 'Soft landing', after: ['roof'],
    goals: [{ type: 'bring', items: { fluff: 6 } }],
    ask: 'I am out of cushion stuffing. Grumps shed the softest fluff. Six handfuls?',
    thanks: 'Like sitting on a cloud. First sofa off the bench is yours.',
    reward: { coins: 40, items: { sofa: 1 } },
  },
  cottage: {
    id: 'cottage', giver: 'maple', title: 'Room to breathe', after: ['roof'],
    goals: [{ type: 'home', tier: 2 }],
    ask: 'People are talking about your cabin. Kindly! Imagine if it were a cottage.',
    thanks: 'Curtains and everything! You have made the valley prettier.',
    reward: { coins: 120, items: { festive: 1 } },
  },
  rare: {
    id: 'rare', giver: 'wren', title: 'Rare plumage', after: ['feathered'],
    goals: [{ type: 'birds', count: 1, rarity: ['Rare', 'Legendary'] }],
    ask: 'There are flamingos on the southern shore and herons in Frostwood. Befriend one and I will be very jealous.',
    thanks: 'I am very jealous. And so happy for you.',
    reward: { coins: 150, items: { birdbath: 1, koi: 1 } },
  },
  bigGrump: {
    id: 'bigGrump', giver: 'flint', title: 'The Big Grump', after: ['tools', 'grumpkins'],
    goals: [{ type: 'shoo', foe: 'bigGrump', count: 1 }],
    ask: 'The grumps have a grandfather. Sits in a glade in north-west Frostwood, grumping. Bring snacks and decent tools.',
    thanks: 'Cheered up the Big Grump? Keep that ember heart. A farmhouse hearth would love it.',
    reward: { coins: 150, items: { crystal: 4 } },
  },
  festival: {
    id: 'festival', giver: 'maple', title: 'The Lantern Festival', after: ['cottage'],
    goals: [{ type: 'home', tier: 3 }, { type: 'birds', count: 4 }],
    ask: 'I think it is time. If your farmhouse shone and four kinds of bird came to see it, we could light the lanterns again.',
    thanks: 'Look up. Look at it all. Every lantern in the Hollow is lit, and that is your doing. Welcome home.',
    reward: { coins: 300, items: { snowman: 2, festive: 1 } },
  },
};

export const QUEST_IDS = Object.keys(QUESTS) as QuestId[];

export interface GoalProgress {
  text: string;
  have: number;
  need: number;
}

export function questProgress(quest: QuestDef, view: QuestView): GoalProgress[] {
  return quest.goals.flatMap((goal): GoalProgress[] => {
    switch (goal.type) {
      case 'bring':
        return (Object.entries(goal.items) as [ItemId, number][]).map(([id, need]) => ({
          text: itemInfo(id).name, have: Math.min(need, countOf(view.bag, id)), need,
        }));
      case 'home':
        return [{ text: `Build the ${HOME_TIERS[goal.tier]!.name.toLowerCase()}`, have: view.homeTier >= goal.tier ? 1 : 0, need: 1 }];
      case 'shoo':
        return [{ text: `Cheer up: ${FOE_NAMES[goal.foe]}`, have: Math.min(goal.count, view.shooed[goal.foe] ?? 0), need: goal.count }];
      case 'birds': {
        const kinds = (Object.keys(view.birds) as BirdId[]).filter((b) => !goal.rarity || goal.rarity.includes(BIRDS[b].rarity));
        const text = goal.rarity ? 'Befriend a rare bird' : goal.count === 1 ? 'Befriend a bird' : 'Kinds of bird befriended';
        return [{ text, have: Math.min(goal.count, kinds.length), need: goal.count }];
      }
    }
  });
}

export function questReady(quest: QuestDef, view: QuestView): boolean {
  return questProgress(quest, view).every((g) => g.have >= g.need);
}

export type QuestLog = Partial<Record<QuestId, 'active' | 'done'>>;

/** The one quest this person wants to talk about: a finished one first, then one to offer, then one under way. */
export function questFor(npc: NpcId, log: QuestLog, view: QuestView): { quest: QuestDef; status: 'ready' | 'offer' | 'active' } | null {
  const theirs = Object.values(QUESTS).filter((q) => q.giver === npc);
  const active = theirs.filter((q) => log[q.id] === 'active');
  const ready = active.find((q) => questReady(q, view));
  if (ready) return { quest: ready, status: 'ready' };
  const next = theirs.find((q) => !log[q.id] && q.after.every((id) => log[id] === 'done'));
  if (next) return { quest: next, status: 'offer' };
  return active[0] ? { quest: active[0], status: 'active' } : null;
}
