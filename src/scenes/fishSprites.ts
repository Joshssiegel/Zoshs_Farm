import type { FishId } from '../logic/fish';
import type { Paint } from './pixels';

export const FISH_WIDTH = 32;
export const FISH_HEIGHT = 22;

type Sprite = (b: Paint, ellipse: (cx: number, cy: number, rx: number, ry: number, color: string) => void) => void;

const BODY: Record<FishId, string> = {
  santa: '#e5484d', puff: '#7cb342', deer: '#b07a4f', ginger: '#c4803f', tinsel: '#9fb4c9', koi: '#fbf3ea', smelt: '#a9d8f2',
  eel: '#fff6f2', star: '#3a3f8f',
};

const SPRITES: Record<FishId, Sprite> = {
  santa(b, ellipse) {
    ellipse(14, 13, 11, 6.5, BODY.santa);
    b(12, 7, 3, 13, '#33272a');
    b(12, 12, 3, 3, '#ffd166');
    ellipse(5, 16, 4, 4, '#fff');
    for (let i = 0; i < 6; i++) b(7 + (i >> 1), 7 - i, 8 - i, 1, '#c62f36');
    b(6, 7, 11, 2, '#fff');
    b(12, 1, 3, 3, '#fff');
  },
  puff(b, ellipse) {
    ellipse(15, 12, 10, 9, BODY.puff);
    ellipse(15, 16, 7, 4, '#d9ed92');
    for (const [x, y] of [[15, 2], [8, 4], [22, 4], [4, 12], [8, 20], [22, 20], [26, 8]] as const) b(x, y, 2, 2, '#4e7d24');
    b(7, 8, 4, 1, '#2f3b1f');
    b(9, 9, 3, 1, '#2f3b1f');
    b(7, 16, 5, 1, '#2f3b1f');
    b(6, 17, 1, 1, '#2f3b1f');
    b(12, 17, 1, 1, '#2f3b1f');
    b(17, 4, 4, 2, '#2e7d32');
    b(21, 5, 2, 2, '#e5484d');
  },
  deer(b, ellipse) {
    ellipse(14, 13, 11, 6.5, BODY.deer);
    ellipse(14, 16, 8, 3, '#f1d3ad');
    for (const [x, y, w, h] of [[11, 2, 1, 6], [8, 3, 3, 1], [8, 1, 1, 2], [12, 4, 3, 1], [14, 2, 1, 2], [18, 3, 1, 5], [19, 4, 3, 1], [21, 2, 1, 2]] as const) b(x, y, w, h, '#6b4226');
    for (const [x, y] of [[8, 0], [14, 1], [21, 1]] as const) b(x, y, 1, 1, '#ffe066');
    b(9, 17, 3, 3, '#ffd166');
    for (const [x, y] of [[17, 11], [21, 13], [19, 9]] as const) b(x, y, 2, 2, '#f1d3ad');
  },
  ginger(b, ellipse) {
    ellipse(14, 13, 11, 7, BODY.ginger);
    ellipse(14, 17, 8, 3, '#e0a35f');
    b(11, 4, 8, 3, '#a5672f');
    // Icing, and buttons.
    for (let x = 6; x < 24; x += 4) {
      b(x, 8, 2, 1, '#fff');
      b(x + 2, 9, 2, 1, '#fff');
    }
    for (const [x, color] of [[12, '#e5484d'], [16, '#46a36b'], [20, '#e5484d']] as const) b(x, 13, 2, 2, color);
  },
  tinsel(b, ellipse) {
    ellipse(14, 13, 12, 5.5, BODY.tinsel);
    ellipse(13, 16, 9, 2.5, '#e6eef5');
    b(12, 5, 7, 3, '#6f86a3');
    // A tinsel garland down its side.
    for (let x = 9; x < 25; x++) {
      const y = 11 + Math.round(Math.sin(x * 0.9));
      b(x, y, 1, 2, x % 3 === 0 ? '#ffd166' : x % 3 === 1 ? '#e5484d' : '#46a36b');
    }
    for (const [x, y] of [[11, 9], [17, 8], [21, 15]] as const) b(x, y, 1, 1, '#fff');
  },
  koi(b, ellipse) {
    ellipse(14, 13, 11, 6.5, BODY.koi);
    ellipse(12, 9, 5, 3, '#e5484d');
    ellipse(21, 13, 3, 3, '#e5484d');
    b(3, 16, 3, 1, '#d9a552');
    b(2, 17, 1, 2, '#d9a552');
    // A sprig of mistletoe on top.
    b(10, 3, 5, 2, '#4e9a5a');
    b(15, 2, 5, 2, '#6fb86f');
    b(13, 5, 2, 2, '#4e9a5a');
    for (const [x, y] of [[12, 5], [15, 5], [14, 4]] as const) b(x, y, 2, 2, '#fff');
  },
  smelt(b, ellipse) {
    ellipse(14, 13, 11, 5, BODY.smelt);
    ellipse(13, 16, 8, 2, '#eaf7ff');
    b(13, 6, 5, 3, '#7fb9e0');
    // Snowflakes.
    for (const [x, y] of [[14, 12], [20, 12]] as const) {
      b(x - 1, y, 3, 1, '#fff');
      b(x, y - 1, 1, 3, '#fff');
    }
  },
  eel(b, ellipse) {
    ellipse(14, 13, 12, 4.5, BODY.eel);
    for (let x = 6; x < 26; x += 5) for (let i = 0; i < 9; i++) b(x + (i >> 1), 17 - i, 2, 1, '#e5484d');
    b(9, 7, 14, 2, '#e5484d');
    b(9, 7, 14, 1, '#ff9a94');
    b(3, 15, 3, 1, '#c98a86');
  },
  star(b, ellipse) {
    ellipse(14, 13, 12, 7, BODY.star);
    ellipse(13, 17, 9, 3, '#8f7fe0');
    for (let x = 8; x < 23; x += 4) b(x, 5 - (x === 12 || x === 16 ? 1 : 0), 2, 3, '#ffd166');
    for (const [x, y] of [[11, 9], [16, 13], [21, 10], [13, 16], [24, 14], [18, 8]] as const) b(x, y, 1, 1, '#fff3b8');
    b(18, 10, 3, 1, '#fff3b8');
    b(19, 9, 1, 3, '#fff3b8');
    b(1, 15, 4, 1, '#ffd166');
    b(1, 17, 3, 1, '#ffd166');
  },
};

/**
 * Draws a fish into a FISH_WIDTH by FISH_HEIGHT box at the painter's origin.
 * Give `silhouette` a colour to draw only its shape, for fish not yet caught.
 */
export function drawFish(paint: Paint, fishId: FishId, silhouette?: string): void {
  const b: Paint = (x, y, w, h, color) => paint(x, y, w, h, silhouette ?? color);
  const ellipse = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    for (let y = 0; y < FISH_HEIGHT; y++) {
      for (let x = 0; x < FISH_WIDTH; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) b(x, y, 1, 1, color);
      }
    }
  };
  // Tail, then the body over it, then the eye.
  for (let i = 0; i < 7; i++) b(24 + i, 12 - i, 1, i < 6 ? 2 * i + 1 : 12, BODY[fishId]);
  SPRITES[fishId](b, ellipse);
  b(7, 11, 2, 2, '#222');
}
