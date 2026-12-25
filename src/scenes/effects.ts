import type { ItemId } from '../logic/items';
import { itemImage } from '../art/things';
import { canvasPaint } from './pixels';

/** Short-lived sparkle: puffs, leaves, hearts, and "+3" with a picture. Purely for show. */
type Effect =
  | { kind: 'gain'; x: number; y: number; t: number; item: ItemId; count: number }
  | { kind: 'bits'; x: number; y: number; t: number; colors: readonly string[]; spread: number }
  | { kind: 'puff'; x: number; y: number; t: number }
  | { kind: 'heart'; x: number; y: number; t: number; bright?: boolean };

const LIFE = { gain: 1.1, bits: 0.5, puff: 0.45, heart: 1 } as const;

/** A 3x5 pixel font with just what the effects need. */
const GLYPHS: Record<string, readonly string[]> = {
  '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '011', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'], '+': ['000', '010', '111', '010', '000'], '!': ['010', '010', '010', '000', '010'],
  z: ['000', '111', '001', '010', '111'], '.': ['000', '000', '000', '000', '010'],
};

export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  const p = canvasPaint(ctx);
  const cells: [number, number][] = [];
  [...text].forEach((ch, i) => GLYPHS[ch]?.forEach((row, dy) => [...row].forEach((bit, dx) => bit === '1' && cells.push([x + i * 4 + dx, y + dy]))));
  for (const [cx, cy] of cells) p(cx - 1, cy - 1, 3, 3, '#33203f');
  for (const [cx, cy] of cells) p(cx, cy, 1, 1, color);
}

const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];

export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  const p = canvasPaint(ctx);
  HEART.forEach((row, dy) => [...row].forEach((bit, dx) => bit === '1' && p(x + dx, y + dy, 1, 1, color)));
  p(x + 1, y + 1, 1, 1, '#ffffff');
}

export function createEffects() {
  let live: Effect[] = [];
  return {
    gain(x: number, y: number, item: ItemId, count: number) {
      const stacked = live.filter((e) => e.kind === 'gain' && e.t < 0.35).length;
      live.push({ kind: 'gain', x, y: y - stacked * 13, t: 0, item, count });
    },
    bits: (x: number, y: number, colors: readonly string[], spread = 14) => void live.push({ kind: 'bits', x, y, t: 0, colors, spread }),
    puff: (x: number, y: number) => void live.push({ kind: 'puff', x, y, t: 0 }),
    /** `bright` hearts are drawn over the night, so it does not dim them. */
    hearts(x: number, y: number, bright = false) {
      for (let i = 0; i < 4; i++) live.push({ kind: 'heart', x: x - 12 + i * 8, y: y - (i % 2) * 6, t: -i * 0.12, bright });
    },
    heart: (x: number, y: number, bright = false) => void live.push({ kind: 'heart', x: x - 3, y, t: 0, bright }),
    clear: () => void (live = []),
    /** Draws, and moves on, either the bright ones or the rest. */
    draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, dt: number, bright = false) {
      const p = canvasPaint(ctx);
      for (const e of live) {
        if ((e.kind === 'heart' && e.bright === true) !== bright) continue;
        e.t += dt;
        if (e.t < 0) continue;
        const x = Math.round(e.x - camX);
        const y = Math.round(e.y - camY);
        const life = e.t / LIFE[e.kind];
        if (e.kind === 'gain') {
          const rise = Math.min(1, life * 2.5) * 12;
          ctx.globalAlpha = life > 0.75 ? (1 - life) * 4 : 1;
          const image = itemImage(e.item);
          const scale = Math.min(1, 16 / image.width);
          ctx.drawImage(image, x - 14, y - 14 - rise, Math.round(image.width * scale), Math.round(image.height * scale));
          drawText(ctx, `+${e.count}`, x + 5, y - 8 - rise, '#fff6dc');
          ctx.globalAlpha = 1;
        } else if (e.kind === 'bits') {
          for (let i = 0; i < 9; i++) {
            const angle = i * 2.4;
            const reach = e.spread * Math.sqrt(life) * (0.5 + ((i * 7) % 5) / 8);
            p(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.7 + life * life * 12, 2, 2, e.colors[i % e.colors.length]!);
          }
        } else if (e.kind === 'puff') {
          const size = Math.round(5 * (1 - life)) + 1;
          for (let i = 0; i < 7; i++) p(x + Math.cos(i * 0.9) * life * 16 - size / 2, y + Math.sin(i * 0.9) * life * 12 - size / 2, size, size, '#fff6ee');
        } else drawHeart(ctx, x + Math.round(Math.sin(e.t * 5) * 2), y - Math.round(life * 16), '#f0607a');
      }
      live = live.filter((e) => e.t < LIFE[e.kind]);
    },
  };
}

export type Effects = ReturnType<typeof createEffects>;
