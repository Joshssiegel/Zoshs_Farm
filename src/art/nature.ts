import type { NodeKind } from '../world/map';
import type { Paint } from '../scenes/pixels';
import { cached, dark, ellipse, lump, makeSprite, type Sprite } from './sprite';

const LEAVES = {
  summer: ['#2f6b4f', '#3f8658', '#5aa364', '#7fc077', '#a5d88a'],
  autumn: ['#a8482f', '#cb6236', '#e5853f', '#f2a94f', '#fbcb6f'],
  blossom: ['#b0567c', '#cf7697', '#e79ab2', '#f6bfcd', '#fde0e6'],
} as const;
const SNOW = ['#c3d3ea', '#dfe9f6', '#f3f8fd', '#ffffff'];

function trunk(p: Paint, x: number, y: number, w: number, h: number, color = '#7d5236'): void {
  p(x, y, w, h, color);
  p(x + w - 2, y, 2, h, dark(color, 0.25));
  p(x, y, 1, h, '#9a6a46');
  p(x - 1, y + h - 2, w + 2, 2, color);
}

function roundTree(p: Paint, variant: number): void {
  const ramp = LEAVES[variant === 2 ? 'autumn' : variant === 3 ? 'blossom' : 'summer'];
  trunk(p, 17, 34, 6, 12);
  const wide = variant % 2;
  lump(p, [
    { x: 12 - wide, y: 26, r: 9 }, { x: 28 + wide, y: 26, r: 9 }, { x: 20, y: 28, r: 10 },
    { x: 15, y: 17, r: 10 }, { x: 25, y: 17, r: 10 }, { x: 20, y: 12, r: 10 },
  ], ramp, 0.3);
  if (variant === 1) for (const [x, y] of [[12, 20], [26, 14], [19, 25], [29, 25], [17, 10]] as const) {
    p(x, y, 2, 2, '#e5484d');
    p(x, y, 1, 1, '#ff9a8a');
  }
}

function pineTree(p: Paint, snowy: boolean, tall: number): void {
  const ramp = snowy ? ['#2b5a63', '#37717a', '#4a8d92', '#6fb0ad'] : ['#24574a', '#2f6f56', '#418a63', '#63a877'];
  const cx = 17;
  const base = 46;
  trunk(p, cx - 2, base - 7, 5, 7, '#6b4630');
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const bottom = base - 6 - i * (8 + tall);
    const reach = 14 - i * 2.8;
    const rows = 13 + tall;
    for (let r = 0; r < rows; r++) {
      const half = Math.max(1, Math.round(reach * (1 - r / rows) + (r % 3 === 0 ? 0.8 : 0)));
      const y = bottom - r;
      p(cx - half, y, half * 2 + 1, 1, ramp[1]!);
      p(cx - half, y, Math.ceil(half * 0.9), 1, ramp[2]!);
      if (r > 3) p(cx - half + 1, y, Math.ceil(half * 0.4), 1, ramp[3]!);
      if (r < 2) p(cx - half, y, half * 2 + 1, 1, ramp[0]!);
      if (snowy && r >= rows - 6) p(cx - half, y, half * 2 + 1, 1, r === rows - 6 ? '#d5e3f3' : '#f6faff');
    }
    if (snowy) for (const dx of [-0.6, 0.1, 0.65]) p(cx + reach * dx, bottom - 3, 3, 2, '#eef5fc');
  }
}

function rock(p: Paint, variant: number, snowy = false): void {
  const ramp = ['#6e6a80', '#8b8799', '#a9a5b3', '#c9c5cf', '#e2dfe4'];
  if (variant % 2) lump(p, [{ x: 8, y: 14, r: 6 }, { x: 14, y: 12, r: 8 }], ramp, 0.12, 0.85);
  else lump(p, [{ x: 10, y: 12, r: 8 }, { x: 16, y: 15, r: 5 }], ramp, 0.12, 0.85);
  p(9, 12, 3, 1, ramp[0]!);
  p(11, 13, 1, 3, ramp[0]!);
  if (snowy) lump(p, [{ x: 11, y: 7, r: 5 }], SNOW, 0.05, 0.6);
}

function bush(p: Paint, berries: boolean): void {
  lump(p, [{ x: 7, y: 14, r: 6 }, { x: 16, y: 14, r: 6 }, { x: 11.5, y: 10, r: 7 }], LEAVES.summer, 0.25);
  if (berries) for (const [x, y] of [[6, 12], [10, 8], [14, 12], [18, 13], [10, 15], [14, 6]] as const) {
    p(x, y, 2, 2, '#f4f0ff');
    p(x + 1, y + 1, 1, 1, '#b7a4e6');
  }
}

function crystal(p: Paint): void {
  const shard = (x: number, base: number, w: number, h: number) => {
    for (let i = 0; i < h; i++) {
      const half = Math.min(w / 2, (i + 1) * 0.8);
      p(x - half, base - h + i, half * 2, 1, '#86c7f5');
      p(x - half, base - h + i, half, 1, '#c9ecff');
      if (i > 2) p(x + half - 1, base - h + i, 1, 1, '#5b93d8');
    }
    p(x - 1, base - h + 3, 1, h / 2, '#ffffff');
  };
  shard(6, 20, 6, 10);
  shard(17, 20, 6, 11);
  shard(11.5, 21, 8, 19);
}

/** What grows on a node, in one of four looks picked by its place. */
export const nodeSprite = cached((kind: NodeKind, variant: number): Sprite => {
  switch (kind) {
    case 'tree':
      return makeSprite(41, 48, (p) => roundTree(p, variant), { ax: 20, ay: 46 });
    case 'pine':
    case 'frostpine':
      return makeSprite(35, 52, (p) => pineTree((x, y, w, h, c) => p(x, y + 5, w, h, c), kind === 'frostpine', variant % 2), { ax: 17, ay: 51 });
    case 'rock':
      return makeSprite(24, 22, (p) => rock(p, variant), { ax: 12, ay: 20 });
    case 'bush':
      return makeSprite(24, 22, (p) => bush(p, true), { ax: 12, ay: 20 });
    case 'crystal':
      return makeSprite(23, 23, crystal, { ax: 12, ay: 21 });
  }
});

/** What is left until it grows back. Null for things that vanish. */
export const goneSprite = cached((kind: NodeKind): Sprite | null => {
  if (kind === 'bush') return makeSprite(24, 22, (p) => bush(p, false), { ax: 12, ay: 20 });
  if (kind === 'rock' || kind === 'crystal') {
    const c = kind === 'rock' ? '#a9a5b3' : '#9fd2f5';
    return makeSprite(16, 8, (p) => {
      p(2, 4, 3, 2, c);
      p(7, 2, 2, 2, c);
      p(11, 4, 3, 2, c);
    }, { ax: 8, ay: 7 });
  }
  return makeSprite(16, 12, (p) => {
    p(4, 5, 8, 5, '#7d5236');
    p(10, 5, 2, 5, '#5f3d2a');
    ellipse(p, 7.5, 4, 4, 2, '#e6bd8a');
    p(6, 4, 4, 1, '#c4935f');
  }, { ax: 8, ay: 11 });
});
