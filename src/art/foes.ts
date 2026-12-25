import type { FoeId } from '../logic/quests';
import type { Paint } from '../scenes/pixels';
import { cached, dark, ellipse, light, lump, makeSprite, silhouette, type Sprite } from './sprite';

/** 0 and 1 are the two halves of a hop, 2 is braced to pounce. */
export type FoePose = 0 | 1 | 2;

/** Cross eyebrows over little eyes, and a pout. They mean well. */
function face(p: Paint, x: number, y: number, gap: number, ink = '#33203f'): void {
  for (const side of [-1, 1]) {
    const ex = x + side * gap;
    p(ex - 1, y, 2, 3, ink);
    p(ex - 1, y, 1, 1, '#fff');
    p(ex - (side < 0 ? 2 : 1), y - 2, 3, 1, ink);
    p(side < 0 ? ex + 1 : ex - 2, y - 1, 1, 1, ink);
    p(ex + side * 2 - (side < 0 ? 0 : 1), y + 4, 2, 1, '#f0787a');
  }
  p(x - 1, y + 4, 3, 1, ink);
  p(x - 2, y + 5, 1, 1, ink);
  p(x + 2, y + 5, 1, 1, ink);
}

/** Cheered up: eyes squeezed shut with joy, pinker cheeks and a smile. */
function happyFace(p: Paint, x: number, y: number, gap: number, ink = '#33203f'): void {
  for (const side of [-1, 1]) {
    const ex = x + side * gap;
    p(ex - 1, y, 2, 1, ink);
    p(ex - 2, y + 1, 1, 2, ink);
    p(ex + 1, y + 1, 1, 2, ink);
    p(side < 0 ? ex - 3 : ex, y + 3, 3, 2, '#ff8fa3');
  }
  p(x - 1, y + 4, 3, 1, ink);
  p(x - 2, y + 3, 1, 1, ink);
  p(x + 2, y + 3, 1, 1, ink);
}

function pumpkin(p: Paint, cx: number, ground: number, rx: number, ry: number, pose: FoePose): void {
  const squash = pose === 2 ? 2 : pose === 1 ? -1 : 0;
  const w = rx + squash;
  const h = ry - squash;
  const cy = ground - h;
  const ramp = ['#c4541f', '#e5703a', '#f08a3c', '#f7a650'];
  lump(p, [{ x: cx - w * 0.5, y: cy, r: h }, { x: cx + w * 0.5, y: cy, r: h }], ramp, 0.05);
  lump(p, [{ x: cx, y: cy, r: h + 1 }], ramp, 0.05);
  for (const dx of [-w * 0.55, w * 0.55]) p(cx + dx, cy - h * 0.6, 1, h * 1.2, '#c4541f');
  p(cx - 1, cy - h - 4, 3, 4, '#4f8a4a');
  p(cx + 1, cy - h - 5, 3, 2, '#6fae5f');
  p(cx - 5, cy - h - 2, 4, 2, '#6fae5f');
}

/** The Big Grump's own, embers and all. */
function grin(p: Paint, y: number, ink: string): void {
  for (const side of [-1, 1]) {
    const x = 25 + side * 8;
    p(x - 2, y, 4, 2, ink);
    p(x - 4, y + 1, 2, 3, ink);
    p(x + 2, y + 1, 2, 3, ink);
    p(x + side * 4 - 2, y + 5, 5, 3, '#ff8fa3');
  }
  p(18, y + 8, 15, 2, '#7a2a1a');
  p(19, y + 10, 13, 2, '#7a2a1a');
  p(21, y + 12, 9, 2, '#7a2a1a');
  p(20, y + 9, 11, 2, '#ffb648');
  p(22, y + 11, 7, 1, '#ffb648');
  p(24, y + 8, 3, 2, '#f08a3c');
}

function draw(p: Paint, kind: FoeId, pose: FoePose, happy = false): void {
  const lift = pose === 1 ? 2 : 0;
  const look = happy ? happyFace : face;
  if (kind === 'grumpkin') {
    pumpkin(p, 13, 23 - lift, 8, 7, pose);
    look(p, 13, 15 - lift + (pose === 2 ? 2 : 0), 4);
  } else if (kind === 'gloomcap') {
    const y = 22 - lift;
    const low = pose === 2 ? 2 : 0;
    p(9, y - 9, 9, 9, '#f1e3d0');
    p(15, y - 8, 3, 8, '#d9c2b0');
    p(8, y - 1, 11, 2, '#e0cdb8');
    lump(p, [{ x: 13, y: y - 9 + low, r: 10 }], ['#5b3f86', '#7552a8', '#8f6cc4', '#b08fe0'], 0.05, 0.75);
    p(8, y - 5 + low, 11, 5 - low, '#f1e3d0');
    for (const [x, dy, s] of [[7, -11, 3], [13, -15, 3], [18, -10, 2], [11, -9, 2]] as const) p(x, y + dy + low, s, s - 1, '#ffe9a8');
    look(p, 13, y - 5 + (happy ? low / 2 - 1 : low), happy ? 4 : 3);
  } else if (kind === 'frostling') {
    const y = 23 - lift;
    const low = pose === 2 ? 2 : 0;
    for (const [dx, h] of [[-6, 5], [-2, 8], [2, 7], [6, 4]] as const) for (let i = 0; i < h; i++) p(13 + dx - (h - i) / 5, y - 11 - h + i + low, 1 + (i / h) * 3, 1, i < 3 ? '#ffffff' : '#c4e8ff');
    lump(p, [{ x: 13, y: y - 7 + low, r: 9 }], ['#6f9cd6', '#92bdec', '#b5d9f7', '#e6f6ff'], 0.05, pose === 2 ? 0.75 : 0.86);
    look(p, 13, y - 8 + low, 4, '#2f3f78');
  } else {
    const y = 44 - lift;
    pumpkin(p, 25, y, 17, 15, pose);
    const top = y - 32 + (pose === 2 ? 4 : 0);
    // Snow on his head, embers in his tummy.
    lump(p, [{ x: 18, y: top + 5, r: 6 }, { x: 26, y: top + 4, r: 7 }, { x: 34, y: top + 6, r: 5 }], ['#cfdcf0', '#e8f1fb', '#ffffff'], 0.05, 0.6);
    p(24, top - 4, 4, 5, '#4f8a4a');
    const ink = '#33203f';
    const fy = y - 19;
    if (happy) grin(p, fy, ink);
    else {
      for (const side of [-1, 1]) {
        const x = 25 + side * 8;
        p(x - 2, fy, 4, 5, ink);
        p(x - 2, fy, 2, 2, '#fff');
        for (let i = 0; i < 6; i++) p(x + side * (i - 2) - 1, fy - 3 - Math.floor(i / 2), 2, 2, ink);
        p(x + side * 4 - 1, fy + 7, 3, 2, '#f0787a');
      }
      p(18, fy + 9, 15, 5, '#7a2a1a');
      p(20, fy + 10, 11, 3, '#ffb648');
      for (const x of [20, 25, 30]) p(x, fy + 9, 2, 2, '#f08a3c');
    }
    ellipse(p, 11, y - 1, 5, 2, dark('#e5703a'));
    ellipse(p, 39, y - 1, 5, 2, dark('#e5703a'));
  }
}

const make = (kind: FoeId, pose: FoePose, happy = false): Sprite =>
  kind === 'bigGrump' ? makeSprite(50, 48, (p) => draw(p, kind, pose, happy), { ay: 46 }) : makeSprite(27, 28, (p) => draw(p, kind, pose, happy), { ay: 25 });

export const happyFoeSprite = cached((kind: FoeId, pose: FoePose): Sprite => make(kind, pose, true));

export const foeSprite = cached((kind: FoeId, pose: FoePose, hurt: boolean): Sprite => {
  const s = make(kind, pose);
  return hurt ? silhouette(s, light('#ffd0c8', 0.6)) : s;
});
