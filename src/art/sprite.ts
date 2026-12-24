import { canvasPaint, type Paint } from '../scenes/pixels';

/** Sprites are drawn once in code, with the same block-of-pixels painter as the pond, then stamped. */
export interface Sprite {
  image: HTMLCanvasElement;
  w: number;
  h: number;
  /** The point that stands on the ground, usually between the feet. */
  ax: number;
  ay: number;
}

const INK = '#33203f';

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return hex.length === 4 ? [((n >> 8) & 15) * 17, ((n >> 4) & 15) * 17, (n & 15) * 17] : [n >> 16, (n >> 8) & 255, n & 255];
}

export function mix(from: string, to: string, amount: number): string {
  const a = rgb(from);
  const b = rgb(to);
  return `#${a.map((v, i) => Math.round(v + (b[i]! - v) * amount).toString(16).padStart(2, '0')).join('')}`;
}

/** Shadows lean towards plum and lights towards cream, which keeps everything warm. */
export const dark = (color: string, amount = 0.28) => mix(color, INK, amount);
export const light = (color: string, amount = 0.35) => mix(color, '#fff6dc', amount);

export function newCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  return canvas.getContext('2d', { willReadFrequently: false })!;
}

/** Runs one pixel of outline round the shape, in a darker shade of whatever it touches. */
function outline(canvas: HTMLCanvasElement, strength: number): void {
  const ctx = contextOf(canvas);
  const { width: w, height: h } = canvas;
  const image = ctx.getImageData(0, 0, w, h);
  const from = new Uint8ClampedArray(image.data);
  const ink = rgb(INK);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (from[i + 3]! > 0) continue;
      // Below first, so the outline takes its colour from the shape it sits on.
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = (ny * w + nx) * 4;
        if (from[n + 3]! < 200) continue;
        for (let c = 0; c < 3; c++) image.data[i + c] = from[n + c]! + (ink[c]! - from[n + c]!) * strength;
        image.data[i + 3] = 255;
        break;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

export interface SpriteOptions {
  ax?: number;
  ay?: number;
  /** How dark the outline is, 0 for none. */
  outline?: number;
}

/** Leave a pixel of margin all round for the outline. */
export function makeSprite(w: number, h: number, draw: (p: Paint) => void, options: SpriteOptions = {}): Sprite {
  const image = newCanvas(w, h);
  draw(canvasPaint(contextOf(image)));
  const strength = options.outline ?? 0.62;
  if (strength > 0) outline(image, strength);
  return { image, w, h, ax: options.ax ?? Math.floor(w / 2), ay: options.ay ?? h - 1 };
}

export function flipped(s: Sprite): Sprite {
  const image = newCanvas(s.w, s.h);
  const ctx = contextOf(image);
  ctx.translate(s.w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(s.image, 0, 0);
  return { ...s, image, ax: s.w - s.ax };
}

/** The same shape in one flat colour, for flashes and silhouettes. */
export function silhouette(s: Sprite, color: string): Sprite {
  const image = newCanvas(s.w, s.h);
  const ctx = contextOf(image);
  ctx.drawImage(s.image, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, s.w, s.h);
  return { ...s, image };
}

/** Remembers what `make` returned for each key. */
export function cached<A extends unknown[], T>(make: (...args: A) => T): (...args: A) => T {
  const made = new Map<string, T>();
  return (...args) => {
    const key = args.join('|');
    let value = made.get(key);
    if (value === undefined) made.set(key, (value = make(...args)));
    return value;
  };
}

export function ellipse(p: Paint, cx: number, cy: number, rx: number, ry: number, color: string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const half = 1 - ((y - cy) / ry) ** 2;
    if (half < 0) continue;
    const reach = Math.sqrt(half) * rx;
    const x0 = Math.ceil(cx - reach);
    const x1 = Math.floor(cx + reach);
    if (x1 >= x0) p(x0, y, x1 - x0 + 1, 1, color);
  }
}

export interface Ball {
  x: number;
  y: number;
  r: number;
}

/**
 * Overlapping balls shaded as one lump, lit from the upper left in flat bands. `ramp` runs from
 * shadow to highlight. Leaves, snow, stone and grumps are all made of these.
 */
export function lump(p: Paint, balls: readonly Ball[], ramp: readonly string[], rough = 0.16, squash = 1): void {
  const x0 = Math.floor(Math.min(...balls.map((b) => b.x - b.r)));
  const x1 = Math.ceil(Math.max(...balls.map((b) => b.x + b.r)));
  const y0 = Math.floor(Math.min(...balls.map((b) => b.y - b.r)));
  const y1 = Math.ceil(Math.max(...balls.map((b) => b.y + b.r)));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let best = -1;
      let lit = 0;
      for (const b of balls) {
        const dx = (x - b.x) / b.r;
        const dy = (y - b.y) / (b.r * squash);
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        const z = Math.sqrt(1 - d);
        const height = z * b.r + b.y * 0.35;
        if (height <= best) continue;
        best = height;
        lit = (-dx * 0.45 - dy * 0.62 + z * 0.5 + 0.62) / 1.6;
      }
      if (best < 0) continue;
      // Clumps of a couple of pixels, not single-pixel noise.
      const grain = ((Math.imul((x >> 1) * 73 + (y >> 1) * 151, 2654435761) >>> 24) / 255 - 0.5) * rough;
      const band = Math.floor((lit + grain) * ramp.length);
      p(x, y, 1, 1, ramp[Math.max(0, Math.min(ramp.length - 1, band))]!);
    }
  }
}

/** Draws text art, one character per pixel. */
export function pixelMap(p: Paint, rows: readonly string[], palette: Readonly<Record<string, string>>, x = 0, y = 0): void {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = palette[row[dx]!];
      if (color) p(x + dx, y + dy, 1, 1, color);
    }
  });
}
