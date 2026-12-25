import { itemInfo, type FurnitureId, type ItemId } from './items';

export type NpcId = 'maple' | 'pearl' | 'nana' | 'bram' | 'flint' | 'wren' | 'pip' | 'buddy';

export interface NpcDef {
  id: NpcId;
  name: string;
  role: string;
  /** Small talk, one line per visit in turn. */
  lines: readonly string[];
  nightLines?: readonly string[];
  shop?: { stock: readonly ItemId[]; upgradesTools?: boolean };
}

/** What is remembered of the Lantern Festival before it is held again, and what is said of it after. */
const USED_TO = 'We used to hold a Lantern Festival. The whole valley glowed.';
const HELD = 'The Lantern Festival is back! Any night you like, let a wish lantern go at the big tree.';

const BRAM_STOCK: readonly FurnitureId[] = ['rug', 'sofa', 'shelf', 'lamp', 'festive', 'plant', 'snowman', 'lantern', 'fence'];

export const NPCS: Readonly<Record<NpcId, NpcDef>> = {
  maple: {
    id: 'maple', name: 'Mayor Maple', role: 'Mayor of Mistletoe Hollow',
    lines: [
      'Welcome to Mistletoe Hollow! Population: seven, plus birds.',
      USED_TO,
      'If you lose your way, open your journal. There is a map in it.',
      'Trees and rocks grow back. The valley is generous like that.',
    ],
    nightLines: ['Up late? The stars are worth it.', 'Mind the grumps after dark. They only want a cuddle, but still.'],
  },
  pearl: {
    id: 'pearl', name: 'Pearl', role: 'Fishmonger',
    lines: [
      'Fresh fish in, fresh coins out. That is the whole business.',
      'River fish are not pond fish. And lake fish? Fancy.',
      'Something enormous and glittery lives in the frost lake. I have seen it. Nobody believes me.',
      'Antlerfins bite best at night. So do Mistletoe Koi.',
    ],
    shop: { stock: ['puff', 'ginger', 'fishbowl'] },
  },
  nana: {
    id: 'nana', name: 'Nana Nog', role: 'Keeper of the Cocoa Pot',
    lines: [
      'Sit, sit. You look one biscuit short of a full tin.',
      'Hearts low? Eat something. Hearts full? Eat something anyway.',
      'With a stove at home you could make my stew. One puffer, two berries, plenty of patience.',
    ],
    shop: { stock: ['cocoa', 'gingerbread', 'jam'] },
  },
  bram: {
    id: 'bram', name: 'Bram', role: 'Carpenter',
    lines: [
      'Measure twice, nap once.',
      'You can raise a house yourself, at your workbench. I just sell the comfy bits.',
      'Put your furniture anywhere you like. Move it as often as you like. That is the fun of it.',
    ],
    shop: { stock: [...BRAM_STOCK, 'wood', 'stone'] },
  },
  flint: {
    id: 'flint', name: 'Flint', role: 'Blacksmith',
    lines: [
      'Good tools fell a tree in half the swings. Good company, half that again.',
      'Crystals? North, past the snow line. Bring a scarf.',
      'Grumps wind up before they pounce. Step aside when they wobble.',
    ],
    shop: { stock: ['stove', 'lantern', 'stone'], upgradesTools: true },
  },
  wren: {
    id: 'wren', name: 'Wren', role: 'Birdkeeper',
    lines: [
      'Birds here grow big enough to ride. It is the air. Or the fish.',
      'Reach out while they peck about. The moment they look up, freeze.',
      'Even a bird that flies off remembers who fed it.',
    ],
    nightLines: ['Shh. Cocoa Owls only come out after dark.', 'They say a swan made of northern lights visits the frost lake at night.'],
    shop: { stock: ['perch', 'birdbath'] },
  },
  pip: {
    id: 'pip', name: 'Pip', role: 'Professional kid',
    lines: ['I counted all the lamps. Then I forgot.', 'I am going to ride a goose to the moon.', 'Bet you cannot run to the bridge and back. I did it in nine.'],
    nightLines: ['I am not up late. You are up late.'],
  },
  buddy: {
    id: 'buddy', name: 'Your fishing buddy', role: 'Always saves you a seat',
    lines: ['There you are! I kept your spot warm.', 'Stand by the water and cast a line. I will bring the scarf.', 'You do the building, I do the sitting. Teamwork.'],
    nightLines: ['The Antlerfins are out. Fancy a cast?'],
  },
};

export const NPC_IDS = Object.keys(NPCS) as NpcId[];

/** Someone's small talk just now, one line per visit in turn. */
export function smallTalk(id: NpcId, night: boolean, festivalHeld: boolean): readonly string[] {
  const { lines, nightLines = [] } = NPCS[id];
  const all = night ? [...nightLines, ...lines] : lines;
  return festivalHeld ? all.map((line) => (line === USED_TO ? HELD : line)) : all;
}

export function buyPrice(id: ItemId): number {
  return Math.ceil(itemInfo(id).value * 2.5);
}
