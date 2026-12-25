import { BIRDS, type BirdId } from '../logic/birds';
import { isFish } from '../logic/fish';
import { FURNITURE, isFurniture, type FurnitureId, type ItemId } from '../logic/items';
import { drawFish, FISH_HEIGHT, FISH_WIDTH } from '../scenes/fishSprites';
import type { Paint } from '../scenes/pixels';
import type { PropKind } from '../world/map';
import { birdSprite } from './birds';
import { bigTreeSprite, buildingSprite } from './buildings';
import { nodeSprite } from './nature';
import { cached, dark, ellipse, light, lump, makeSprite, type Sprite } from './sprite';

const WOOD = '#b98252';
const PINE = '#d9a86c';

/** A plank box seen from the front and a little above: a top and a front. */
function box(p: Paint, x: number, y: number, w: number, top: number, front: number, color: string): void {
  p(x, y, w, top, light(color, 0.3));
  p(x, y + top, w, front, color);
  p(x, y + top, w, 1, dark(color, 0.2));
  p(x + w - 2, y + top + 1, 2, front - 1, dark(color, 0.16));
}

function drawLamp(p: Paint, lit = true): void {
  p(8, 14, 3, 24, '#4a4460');
  p(8, 14, 1, 24, '#6e6788');
  p(6, 36, 7, 3, '#4a4460');
  p(5, 3, 9, 11, '#4a4460');
  p(6, 5, 7, 7, lit ? '#ffd97a' : '#cbb98a');
  p(8, 6, 3, 4, '#fff6c9');
  p(4, 2, 11, 2, '#4a4460');
  p(7, 0, 5, 2, '#6e6788');
  // A sprig and a bow.
  p(5, 14, 9, 2, '#3f8658');
  p(8, 15, 3, 2, '#e5484d');
}

const furniture: Record<FurnitureId, () => Sprite> = {
  rug: () => makeSprite(48, 32, (p) => {
    p(1, 3, 46, 26, '#c4574f');
    p(3, 5, 42, 22, '#fbe8c6');
    p(5, 7, 38, 18, '#c4574f');
    for (let x = 8; x < 40; x += 8) for (let i = 0; i < 4; i++) p(x + 3 - i, 12 + i, i * 2 + 1, 1, '#ffd166'), p(x + i, 16 + i, 7 - i * 2, 1, '#ffd166');
    for (let y = 3; y < 29; y += 3) { p(0, y, 1, 2, '#fff6dc'); p(47, y, 1, 2, '#fff6dc'); }
  }, { outline: 0, ax: 24, ay: 31 }),
  lamp: () => makeSprite(18, 28, (p) => {
    p(8, 12, 2, 12, '#8a5a3a');
    p(5, 24, 8, 2, '#8a5a3a');
    lump(p, [{ x: 8.5, y: 8, r: 6.5 }], ['#f7b95a', '#ffd97a', '#fff0b8'], 0.02);
    for (const y of [4, 8, 12]) p(3, y, 12, 1, '#f2a94f');
  }, { ax: 9, ay: 27 }),
  table: () => makeSprite(34, 24, (p) => {
    p(4, 13, 3, 9, dark(PINE)); p(27, 13, 3, 9, dark(PINE));
    box(p, 1, 5, 32, 7, 4, PINE);
    p(12, 1, 5, 5, '#e8647c'); p(17, 2, 2, 2, '#e8647c'); p(13, 1, 3, 1, '#6b4226');
    p(21, 6, 6, 2, '#fff6dc');
  }, { ax: 17, ay: 23 }),
  // Wide enough to show on both sides of whoever sits on it.
  chair: () => makeSprite(24, 24, (p) => {
    p(5, 2, 14, 11, PINE); p(7, 4, 10, 3, light(PINE)); p(7, 9, 10, 1, dark(PINE));
    p(2, 18, 3, 4, dark(PINE)); p(19, 18, 3, 4, dark(PINE));
    box(p, 2, 12, 20, 4, 2, PINE);
    p(5, 12, 14, 2, '#e8647c');
    for (const x of [1, 20]) { p(x, 8, 3, 2, light(PINE)); p(x, 10, 3, 5, dark(PINE)); }
  }, { ax: 12, ay: 23 }),
  sofa: () => makeSprite(36, 26, (p) => {
    lump(p, [{ x: 10, y: 9, r: 8 }, { x: 18, y: 8, r: 8 }, { x: 26, y: 9, r: 8 }], ['#3f7f86', '#559aa0', '#74b7ba'], 0.04, 0.9);
    p(3, 9, 30, 11, '#559aa0');
    p(5, 12, 12, 6, '#8ccfcf'); p(19, 12, 12, 6, '#8ccfcf');
    p(5, 17, 26, 2, '#3f7f86');
    p(1, 10, 5, 11, '#74b7ba'); p(30, 10, 5, 11, '#4a8b91');
    p(23, 8, 6, 6, '#ffd166'); p(24, 9, 2, 2, '#fff0b8');
    p(3, 21, 3, 3, '#6b4226'); p(30, 21, 3, 3, '#6b4226');
  }, { ax: 18, ay: 25 }),
  plant: () => makeSprite(20, 28, (p) => {
    for (const [dx, h] of [[-6, 8], [-3, 13], [0, 16], [3, 13], [6, 8]] as const) for (let i = 0; i < h; i++) {
      const x = 9 + (dx * i) / h;
      p(x, 18 - i, 2, 1, i > h * 0.6 ? '#8cc48f' : '#418a63');
      if (i % 3 === 1) p(x - 2, 18 - i, 6, 1, '#5aa364');
    }
    box(p, 5, 17, 10, 2, 7, '#c9764f');
  }, { ax: 10, ay: 27 }),
  shelf: () => makeSprite(34, 38, (p) => {
    box(p, 2, 2, 30, 3, 32, WOOD);
    const books = ['#c4574f', '#4f8fb5', '#e8b04f', '#6fae7f', '#8a6bb0', '#e8647c'];
    for (const [row, y] of [8, 18, 28].entries()) {
      p(4, y - 1, 26, 8, '#6b4630');
      for (let x = 5, i = row; x < 28; i++) {
        const w = 2 + (i % 2);
        const h = 5 + ((i * 3) % 3);
        if ((i + row) % 7 !== 4) p(x, y + 7 - h, w, h, books[(i * 5) % 6]!);
        x += w;
      }
    }
  }, { ax: 17, ay: 37 }),
  fishbowl: () => makeSprite(18, 28, (p) => {
    box(p, 3, 16, 12, 2, 8, WOOD);
    ellipse(p, 8.5, 10, 7, 6.5, '#bfe8f7'); ellipse(p, 8.5, 11, 6, 5, '#7cc4f2');
    p(5, 3, 7, 2, '#eafaff');
    p(7, 10, 4, 3, '#f08a3c'); p(5, 9, 2, 5, '#f08a3c'); p(10, 10, 1, 1, '#33203f');
    p(4, 7, 2, 2, '#ffffff'); p(5, 14, 7, 1, '#e8c56e');
  }, { ax: 9, ay: 27 }),
  stove: () => makeSprite(20, 38, (p) => {
    p(12, 1, 4, 16, '#4a4460'); p(11, 1, 6, 2, '#6e6788');
    box(p, 2, 14, 16, 4, 16, '#5b5570');
    p(5, 21, 10, 8, '#33203f'); p(6, 22, 8, 6, '#ff9a3c'); p(7, 24, 6, 4, '#ffd97a');
    for (const x of [8, 11]) p(x, 21, 1, 8, '#33203f');
    p(4, 11, 7, 4, '#c4574f'); p(4, 11, 7, 1, '#e88a7f'); p(11, 12, 2, 1, '#c4574f');
    p(3, 34, 3, 2, '#33203f'); p(14, 34, 3, 2, '#33203f');
  }, { ax: 10, ay: 37 }),
  perch: () => makeSprite(20, 28, (p) => {
    p(9, 9, 2, 15, WOOD); p(2, 8, 16, 2, WOOD); p(2, 8, 16, 1, light(WOOD)); p(5, 24, 10, 2, dark(WOOD));
    p(3, 10, 3, 3, '#ffd166');
  }, { ax: 10, ay: 27 }),
  festive: () => makeSprite(27, 40, (p) => {
    box(p, 9, 32, 8, 1, 5, '#c4574f');
    for (let i = 0; i < 3; i++) for (let r = 0; r < 13; r++) {
      const half = Math.round((11 - i * 2.5) * (1 - r / 14));
      const y = 31 - i * 8 - r;
      p(13 - half, y, half * 2 + 1, 1, r < 2 ? '#2f6f56' : '#418a63');
      p(13 - half, y, half, 1, r < 2 ? '#418a63' : '#63a877');
    }
    for (const [x, y, c] of [[7, 28, 0], [15, 27, 1], [11, 23, 2], [17, 20, 3], [9, 18, 1], [13, 14, 0], [19, 29, 2]] as const) p(x, y, 2, 2, ['#e5484d', '#ffd166', '#8ecae6', '#ff9ab0'][c]!);
    p(12, 1, 3, 5, '#ffd166'); p(11, 2, 5, 2, '#ffd166');
  }, { ax: 13, ay: 39 }),
  fence: () => makeSprite(18, 20, (p) => {
    p(0, 8, 18, 2, '#fff6dc'); p(0, 13, 18, 2, '#fff6dc');
    for (const x of [2, 8, 14]) { p(x, 4, 3, 14, '#fffdf5'); p(x + 1, 3, 1, 1, '#fffdf5'); p(x + 2, 5, 1, 13, '#d8c9b8'); }
  }, { ax: 9, ay: 18, outline: 0.45 }),
  lantern: () => makeSprite(16, 26, (p) => {
    p(7, 13, 2, 11, '#6b4226'); p(5, 23, 6, 2, '#6b4226');
    p(3, 3, 10, 11, '#6b4226'); p(4, 5, 8, 7, '#ffd97a'); p(6, 6, 4, 4, '#fff6c9'); p(2, 2, 12, 2, '#8a5a3a'); p(6, 0, 4, 2, '#8a5a3a');
  }, { ax: 8, ay: 25 }),
  flowers: () => makeSprite(18, 18, (p) => {
    ellipse(p, 8.5, 12, 8, 4, '#8a5a3a');
    for (const [x, y, c] of [[3, 8, 0], [8, 5, 1], [13, 8, 0], [5, 11, 2], [11, 11, 1]] as const) {
      p(x, y + 2, 1, 4, '#418a63');
      const color = ['#e8647c', '#fff6dc', '#b79ae6'][c]!;
      p(x - 1, y, 3, 1, color); p(x, y - 1, 1, 3, color); p(x, y, 1, 1, '#ffd166');
    }
  }, { ax: 9, ay: 17 }),
  snowman: () => makeSprite(24, 32, (p) => {
    const snow = ['#b9cde8', '#dbe8f6', '#f2f8fd', '#ffffff'];
    lump(p, [{ x: 11.5, y: 23, r: 7.5 }], snow, 0.03); lump(p, [{ x: 11.5, y: 12, r: 6 }], snow, 0.03);
    p(1, 17, 5, 1, '#6b4226'); p(17, 16, 5, 1, '#6b4226');
    p(6, 15, 11, 2, '#e5484d'); p(14, 17, 2, 4, '#e5484d');
    p(9, 10, 1, 2, '#33203f'); p(13, 10, 1, 2, '#33203f'); p(11, 12, 4, 1, '#f08a3c');
    p(11, 21, 1, 1, '#33203f'); p(11, 25, 1, 1, '#33203f');
    p(6, 5, 11, 2, '#4a4460'); p(8, 1, 7, 4, '#4a4460'); p(8, 4, 7, 1, '#ffd166');
  }, { ax: 12, ay: 30 }),
  birdbath: () => makeSprite(22, 24, (p) => {
    p(8, 10, 5, 10, '#b7b2bf'); p(12, 10, 2, 10, '#8b8799'); p(5, 20, 12, 2, '#a9a5b3');
    ellipse(p, 10.5, 8, 9.5, 4, '#c9c5cf'); ellipse(p, 10.5, 7, 7.5, 2.5, '#7cc4f2'); p(7, 6, 4, 1, '#e6f6ff');
  }, { ax: 11, ay: 23 }),
};

export const furnitureSprite = cached((id: FurnitureId): Sprite => furniture[id]());

export const bedSprite = cached((): Sprite =>
  makeSprite(20, 38, (p) => {
    box(p, 1, 2, 18, 3, 6, WOOD);
    p(2, 9, 16, 26, '#fff6dc');
    p(4, 10, 12, 6, '#ffffff'); p(4, 15, 12, 1, '#d9cfe0');
    p(2, 18, 16, 15, '#e8647c');
    for (let y = 18; y < 33; y += 5) for (let x = 2; x < 18; x += 5) p(x, y, 3, 3, (x + y) % 2 ? '#ffd166' : '#8ecae6');
    p(2, 18, 16, 2, '#fff6dc');
    p(1, 33, 18, 4, WOOD); p(1, 33, 18, 1, light(WOOD));
  }, { ax: 10, ay: 37 }),
);

/** On a little shelf over the bed, in every home. `flame` is 0 when it is out, or else which way it leans. */
export const candleSprite = cached((flame: 0 | 1 | 2): Sprite =>
  makeSprite(16, 18, (p) => {
    p(2, 14, 12, 2, PINE); p(2, 14, 12, 1, light(PINE)); p(4, 16, 1, 1, dark(PINE)); p(11, 16, 1, 1, dark(PINE));
    p(5, 12, 6, 2, '#c9764f'); p(11, 11, 2, 2, '#c9764f');
    p(6, 7, 4, 5, '#fff6dc'); p(9, 7, 1, 5, '#e8d5b4');
    if (!flame) p(8, 6, 1, 1, '#6b4226');
    else {
      p(7, 2, 2, 5, '#ffd166'); p(6, 4, 4, 2, '#ffd166'); p(flame === 1 ? 7 : 8, 1, 1, 1, '#ffd166');
      p(7, 4, 2, 2, '#ffffff');
    }
  }, { ax: 8, ay: 17 }),
);

const props: Record<Exclude<PropKind, 'hall' | 'cafe' | 'smithy' | 'fishmonger' | 'carpenter' | 'aviary' | 'cottageA' | 'cottageB' | 'bigtree' | 'wildtree' | 'wildpine' | 'wildfrost'>, () => Sprite> = {
  lamp: () => makeSprite(19, 41, (p) => drawLamp((x, y, w, h, c) => p(x, y + 1, w, h, c)), { ax: 9, ay: 40 }),
  // Its arms show on both sides of two people sitting on it.
  bench: () => makeSprite(46, 20, (p) => {
    p(4, 3, 38, 3, PINE); p(4, 7, 38, 2, PINE); p(4, 3, 38, 1, light(PINE));
    p(3, 10, 40, 4, light(PINE, 0.2)); p(3, 13, 40, 2, dark(PINE));
    p(2, 15, 3, 4, '#4a4460'); p(41, 15, 3, 4, '#4a4460');
    for (const x of [1, 41]) { p(x, 6, 4, 2, light(PINE)); p(x, 8, 4, 7, dark(PINE)); }
  }, { ax: 23, ay: 19 }),
  workbench: () => makeSprite(36, 28, (p) => {
    p(4, 14, 4, 12, dark(WOOD)); p(28, 14, 4, 12, dark(WOOD));
    box(p, 1, 7, 34, 7, 5, WOOD);
    p(6, 6, 9, 3, '#c9c5cf'); p(6, 9, 9, 1, '#8b8799'); p(14, 5, 5, 4, '#c4574f');
    p(22, 3, 3, 6, '#8a5a3a'); p(20, 1, 7, 4, '#8b8799'); p(20, 1, 7, 1, '#c9c5cf');
    p(9, 21, 16, 4, PINE); p(9, 21, 16, 1, light(PINE));
  }, { ax: 18, ay: 27 }),
  mailbox: () => makeSprite(18, 28, (p) => {
    p(8, 13, 3, 13, WOOD);
    p(2, 5, 14, 9, '#4f8fb5'); p(3, 3, 12, 2, '#4f8fb5'); p(3, 4, 10, 1, '#8ecae6'); p(4, 7, 6, 5, '#3a6f91');
    p(15, 1, 1, 7, '#fff6dc'); p(12, 1, 4, 3, '#e5484d');
  }, { ax: 9, ay: 27 }),
  sign: () => makeSprite(22, 24, (p) => {
    p(9, 12, 3, 11, dark(WOOD)); p(1, 3, 20, 11, WOOD); p(1, 3, 20, 1, light(WOOD)); p(1, 13, 20, 1, dark(WOOD));
    p(4, 6, 13, 1, '#6b4226'); p(4, 9, 9, 1, '#6b4226');
    p(2, 1, 18, 2, '#f6faff');
  }, { ax: 11, ay: 23 }),
  barrel: () => makeSprite(18, 24, (p) => {
    p(3, 4, 12, 18, WOOD); p(2, 7, 14, 12, WOOD); p(12, 6, 3, 15, dark(WOOD));
    p(2, 8, 14, 2, '#6e6788'); p(2, 17, 14, 2, '#6e6788');
    ellipse(p, 8.5, 4, 6, 2, light(WOOD, 0.35));
  }, { ax: 9, ay: 23 }),
  crates: () => makeSprite(20, 30, (p) => {
    box(p, 2, 14, 16, 3, 12, PINE); p(3, 21, 14, 1, dark(PINE)); box(p, 4, 2, 12, 3, 9, PINE); p(5, 9, 10, 1, dark(PINE));
  }, { ax: 10, ay: 29 }),
  well: () => makeSprite(30, 38, (p) => {
    p(4, 10, 3, 16, WOOD); p(23, 10, 3, 16, WOOD);
    for (let r = 0; r < 10; r++) p(14.5 - 3 - r * 1.1, 2 + r, 7 + r * 2.2, 1, r % 4 === 3 ? '#8a3a33' : '#c4574f');
    p(11, 1, 8, 2, '#f6faff');
    p(14, 12, 1, 8, '#fff6dc'); p(12, 18, 5, 4, '#8a5a3a');
    ellipse(p, 14.5, 25, 12, 4, '#c9c5cf'); ellipse(p, 14.5, 25, 9, 2.5, '#2f7fc1');
    p(3, 26, 24, 9, '#a9a5b3');
    for (let y = 27; y < 35; y += 3) for (let x = 3 + (y % 2) * 3; x < 26; x += 7) p(x, y, 1, 3, '#847b8c');
    p(3, 34, 24, 1, '#847b8c');
  }, { ax: 15, ay: 36 }),
  stall: () => makeSprite(52, 44, (p) => {
    p(3, 12, 3, 30, WOOD); p(46, 12, 3, 30, WOOD);
    box(p, 2, 24, 48, 6, 12, PINE);
    for (const [x, c] of [[6, '#7cb342'], [15, '#e5484d'], [24, '#e58a3a'], [33, '#8ecae6']] as const) { ellipse(p, x + 4, 26, 4, 2, c); p(x + 8, 25, 2, 4, c); p(x + 2, 25, 1, 1, '#33203f'); }
    for (let x = 1; x < 51; x++) { const c = Math.floor(x / 6) % 2 ? '#fff6dc' : '#4f9fcb'; p(x, 3, 1, 10, c); p(x, 13, 1, x % 6 < 3 ? 2 : 1, dark(c, 0.15)); }
    p(1, 2, 50, 2, '#f6faff');
  }, { ax: 26, ay: 43 }),
  logs: () => makeSprite(34, 22, (p) => {
    for (const [x, y] of [[2, 12], [12, 12], [22, 12], [7, 4], [17, 4]] as const) { ellipse(p, x + 4.5, y + 4, 5, 4, WOOD); ellipse(p, x + 4.5, y + 4, 3.5, 2.7, '#f0cf9c'); ellipse(p, x + 4.5, y + 4, 1.5, 1.2, '#c4935f'); }
  }, { ax: 17, ay: 20 }),
};

export const propSprite = cached((kind: PropKind, variant: number, lit: boolean): Sprite => {
  switch (kind) {
    case 'bigtree': return bigTreeSprite(lit);
    case 'wildtree': return nodeSprite('tree', variant);
    case 'wildpine': return nodeSprite('pine', variant);
    case 'wildfrost': return nodeSprite('frostpine', variant);
    case 'hall': case 'cafe': case 'smithy': case 'fishmonger': case 'carpenter': case 'aviary': case 'cottageA': case 'cottageB':
      return buildingSprite(kind);
    default: return props[kind]();
  }
});

const small: Record<string, (p: Paint) => void> = {
  wood(p) { for (const [x, y] of [[2, 9], [4, 4]] as const) { p(x, y, 13, 5, WOOD); p(x, y, 13, 1, light(WOOD)); p(x, y + 4, 13, 1, dark(WOOD)); ellipse(p, x + 13, y + 2, 2, 2, '#f0cf9c'); } },
  stone(p) { lump(p, [{ x: 7, y: 11, r: 5 }, { x: 12, y: 9, r: 6 }], ['#6e6a80', '#8b8799', '#a9a5b3', '#c9c5cf', '#e2dfe4'], 0.1, 0.8); },
  berry(p) { p(9, 2, 1, 5, '#418a63'); p(10, 3, 4, 2, '#5aa364'); for (const [x, y] of [[6, 9], [12, 9], [9, 13]] as const) lump(p, [{ x, y, r: 3.4 }], ['#a894dc', '#d9cdf7', '#ffffff'], 0.02); },
  fluff(p) { lump(p, [{ x: 6, y: 11, r: 4.5 }, { x: 13, y: 11, r: 4.5 }, { x: 9.5, y: 7, r: 5 }], ['#d9c2dc', '#f0e2f2', '#ffffff'], 0.1); },
  crystal(p) { for (const [x, h, w] of [[6, 9, 4], [13, 8, 4], [9.5, 15, 6]] as const) for (let i = 0; i < h; i++) { const half = Math.min(w / 2, (i + 1) * 0.8); p(x - half, 17 - h + i, half * 2, 1, '#86c7f5'); p(x - half, 17 - h + i, half, 1, '#d9f3ff'); } },
  ember(p) { for (const [x, y] of [[6, 7], [12, 7]] as const) lump(p, [{ x, y, r: 4 }], ['#e5703a', '#ff9a3c', '#ffd97a'], 0.02); for (let i = 0; i < 8; i++) p(2.5 + i, 9 + i, 14 - i * 2, 1, i < 3 ? '#ff9a3c' : '#e5703a'); p(8, 7, 3, 4, '#fff0b8'); },
  cocoa(p) { p(3, 6, 10, 10, '#e5484d'); p(3, 6, 2, 10, '#ff8a80'); p(13, 8, 3, 1, '#e5484d'); p(15, 8, 1, 5, '#e5484d'); p(13, 12, 3, 1, '#e5484d'); p(3, 5, 10, 2, '#6b3f2a'); p(5, 4, 4, 2, '#ffffff'); p(6, 1, 1, 2, '#e8dff0'); p(10, 0, 1, 3, '#e8dff0'); },
  gingerbread(p) { const c = '#c4803f'; ellipse(p, 9, 5, 3.6, 3.6, c); p(3, 8, 13, 3, c); p(6, 8, 7, 6, c); p(5, 13, 3, 4, c); p(11, 13, 3, 4, c); p(7, 4, 1, 1, '#fff'); p(11, 4, 1, 1, '#fff'); p(8, 6, 3, 1, '#fff'); p(9, 9, 1, 1, '#e5484d'); p(9, 12, 1, 1, '#46a36b'); p(3, 8, 1, 3, '#fff'); p(15, 8, 1, 3, '#fff'); },
  jam(p) { p(4, 6, 11, 11, '#a894dc'); p(4, 6, 3, 11, '#c9bbf0'); p(3, 2, 13, 4, '#e8647c'); for (let x = 3; x < 16; x += 4) p(x, 2, 2, 2, '#fff6dc'); p(6, 9, 7, 5, '#fff6dc'); p(8, 10, 3, 3, '#8a6bb0'); },
  stew(p) { p(2, 8, 15, 5, '#4f8fb5'); p(4, 13, 11, 3, '#3a6f91'); ellipse(p, 9, 8, 7.5, 2.5, '#f2b26a'); p(5, 7, 3, 2, '#7cb342'); p(10, 8, 3, 1, '#fff0d8'); p(6, 1, 1, 3, '#e8dff0'); p(11, 2, 1, 3, '#e8dff0'); },
};

/** The picture for anything in the bag. */
export const itemImage = cached((id: ItemId): HTMLCanvasElement => {
  if (isFish(id)) return makeSprite(FISH_WIDTH, FISH_HEIGHT, (p) => drawFish(p, id), { outline: 0 }).image;
  if (isFurniture(id)) return furnitureSprite(id).image;
  return makeSprite(19, 19, small[id]!).image;
});

export const birdImage = cached((id: BirdId): HTMLCanvasElement => birdSprite(id, 0, 'right').image);

export const RARITY_COLOR = { Common: '#7d8a6a', Uncommon: '#3d7fa8', Rare: '#8a5bb0', Legendary: '#d08a1e' } as const;
export const rarityOf = (id: BirdId) => BIRDS[id].rarity;
export const footprintOf = (id: FurnitureId) => FURNITURE[id];
