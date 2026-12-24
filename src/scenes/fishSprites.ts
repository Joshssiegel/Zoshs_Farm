import type { FishId } from '../logic/fish';
import type { Paint } from './pixels';

export const FISH_WIDTH = 32;
export const FISH_HEIGHT = 22;

type Sprite = (b: Paint, ellipse: (cx: number, cy: number, rx: number, ry: number, color: string) => void) => void;

const BODY: Record<FishId, string> = { santa: '#e5484d', puff: '#7cb342', deer: '#b07a4f' };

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
