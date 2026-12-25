import { newCanvas } from '../art/sprite';
import { TILE, type GameMap } from '../world/map';
import { canvasPaint } from './pixels';
import type { Glow } from './worldView';

/** What the night looks like, and how the lamps push it back. */
interface Mood {
  /** Laid over everything the light does not reach. */
  night: string;
  /** How much of the night the lamps can take away where they are brightest. */
  lift: number;
  /** How strongly their amber takes the blue and green out of what they light. */
  tint: number;
  /** How strongly pale things in it shine, such as the lamp itself. */
  shine: number;
  /** Lamps reach further in a room, off its walls and ceiling. */
  reach: number;
}
const OUTDOORS: Mood = { night: 'rgba(27, 24, 78, 0.56)', lift: 0.9, tint: 0.42, shine: 0.48, reach: 1 };
const INDOORS: Mood = { night: 'rgba(72, 34, 62, 0.28)', lift: 0.95, tint: 0.28, shine: 0.3, reach: 1.7 };

const AMBER = '255, 169, 92';
const WHITE = '255, 255, 255';
/** Smaller glows than this are only sparks, such as fireflies, and too faint to colour anything. */
const SPARK = 10;
/** How much of their own colours people and creatures keep in lamplight, so a blue hat stays blue. */
const TRUE_COLORS = 0.85;

const glowSprites = new Map<string, HTMLCanvasElement>();
/** Rings of light, stepped so they stay pixel art. */
function glow(radius: number, color: string): HTMLCanvasElement {
  let canvas = glowSprites.get(color + radius);
  if (canvas) return canvas;
  canvas = newCanvas(radius * 2 + 1, radius * 2 + 1);
  const p = canvasPaint(canvas.getContext('2d')!);
  for (const [k, alpha] of [[1, 0.3], [0.78, 0.38], [0.55, 0.5], [0.32, 0.65]] as const) {
    const r = Math.round(radius * k);
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      p(radius - half, radius + dy, half * 2 + 1, 1, `rgba(${color}, ${alpha})`);
    }
  }
  glowSprites.set(color + radius, canvas);
  return canvas;
}

/**
 * Draws the night over a finished picture of the world, and the light in it. Call `begin` before
 * drawing the world, and `saw` for each sprite in it, so that it knows who is to be seen where.
 */
export function createLamplight() {
  let shade: HTMLCanvasElement | null = null;
  /** All the lamplight together. Pools that overlap only ever fill it up, so no spot gets brighter than one good lamp. */
  let pools: HTMLCanvasElement | null = null;
  /** The people and creatures in sight, without the parts that something stands in front of. */
  let folk: HTMLCanvasElement | null = null;
  let folkPen: CanvasRenderingContext2D | null = null;
  let anyone = false;

  const cleared = (canvas: HTMLCanvasElement | null, w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    if (!canvas || canvas.width !== w || canvas.height !== h) canvas = newCanvas(w, h);
    const c = canvas.getContext('2d')!;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, w, h);
    return [canvas, c];
  };

  return {
    begin(w: number, h: number, dark: number): void {
      folkPen = null;
      anyone = false;
      if (dark > 0) [folk, folkPen] = cleared(folk, w, h);
    },
    saw(image: HTMLCanvasElement, x: number, y: number, living: boolean, alpha: number): void {
      if (!folkPen || (!living && !anyone)) return;
      anyone = true;
      folkPen.globalCompositeOperation = living ? 'source-over' : 'destination-out';
      folkPen.globalAlpha = alpha;
      folkPen.drawImage(image, x, y);
    },
    draw(ctx: CanvasRenderingContext2D, w: number, h: number, map: GameMap, cx: number, cy: number, dark: number, glows: readonly Glow[]): void {
      if (dark <= 0) return;
      const indoors = map.id === 'house';
      const mood = indoors ? INDOORS : OUTDOORS;
      let s: CanvasRenderingContext2D;
      let l: CanvasRenderingContext2D;
      [shade, s] = cleared(shade, w, h);
      [pools, l] = cleared(pools, w, h);
      s.fillStyle = mood.night;
      s.fillRect(0, 0, w, h);
      s.globalCompositeOperation = 'destination-out';
      for (const g of glows) {
        const warm = !g.cool && g.r > SPARK;
        const r = Math.round(warm ? g.r * mood.reach : g.r);
        const x = Math.round(g.x - cx);
        const y = Math.round(g.y - cy);
        if (x < -r || y < -r || x > w + r || y > h + r) continue;
        (warm ? l : s).drawImage(glow(r, warm ? AMBER : WHITE), x - r, y - r);
      }
      s.globalAlpha = mood.lift;
      s.drawImage(pools, 0, 0);
      if (anyone) {
        l.globalCompositeOperation = 'destination-out';
        l.globalAlpha = TRUE_COLORS;
        l.drawImage(folk!, 0, 0);
      }
      folkPen = null;

      ctx.save();
      if (indoors) {
        // The light stays inside the walls, and on the doormat.
        ctx.beginPath();
        ctx.rect(TILE - 3 - cx, -cy, (map.w - 2) * TILE + 6, (map.h - 1) * TILE + 3);
        ctx.rect(map.door.x * TILE - 3 - cx, map.door.y * TILE - cy, TILE + 6, TILE + 3);
        ctx.clip();
      }
      ctx.globalAlpha = dark;
      ctx.drawImage(shade, 0, 0);
      // Both of these pull colours towards amber and never past it, so grass turns golden and pale stone does not bleach.
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = mood.shine * dark;
      ctx.drawImage(pools, 0, 0);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = mood.tint * dark;
      ctx.drawImage(pools, 0, 0);
      ctx.restore();
    },
  };
}
