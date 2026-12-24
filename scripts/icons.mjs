// Draws the app icons from the game's own fish sprite into public/. Run with `npm run icons`.
// Needs Node 22.18 or newer, which can import the TypeScript sprite file directly.
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { drawFish } from '../src/scenes/fishSprites.ts';

const OUT = new URL('../public/', import.meta.url);

/** The fish with a one-pixel outline, as a list of art-pixel rectangles. */
function fishPixels() {
  const rects = [];
  const add = (dx, dy, color) => drawFish((x, y, w, h, c) => rects.push([x + dx, y + dy, w, h, c]), 'santa', color);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) add(dx, dy, '#1d2150');
  add(0, 0);
  return rects;
}

/** `scale` is the size of one art pixel. `safe` checks the fish stays inside the maskable safe circle. */
function icon(size, scale, safe = false) {
  const rgb = Buffer.alloc(size * size * 3);
  const fill = (x, y, w, h, color) => {
    const bytes = Buffer.from(color.length === 4 ? [...color.slice(1)].map((c) => c + c).join('') : color.slice(1), 'hex');
    for (let j = Math.max(0, y); j < Math.min(size, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(size, x + w); i++) bytes.copy(rgb, (j * size + i) * 3);
    }
  };

  const rects = fishPixels();
  const left = Math.min(...rects.map((r) => r[0]));
  const right = Math.max(...rects.map((r) => r[0] + r[2]));
  const top = Math.min(...rects.map((r) => r[1]));
  const bottom = Math.max(...rects.map((r) => r[1] + r[3]));
  const ox = Math.round((size - (right - left) * scale) / 2) - left * scale;
  const oy = Math.round((size - (bottom - top) * scale) / 2) - top * scale;
  /** A rectangle in art pixels, measured from the fish's origin. */
  const art = (x, y, w, h, color) => fill(ox + x * scale, oy + y * scale, w * scale, h * scale, color);

  // Dusk sky and water, edge to edge, with the pond scene's colours.
  const far = Math.ceil(size / scale);
  art(-far, -far, 3 * far, 2 * far, '#f7b0b8');
  art(-far, -3, 3 * far, 6, '#ffc9a9');
  art(-far, 3, 3 * far, far, '#2f7fc1');
  for (const [x, y, w] of [[-4, 7, 8], [27, 6, 7], [3, 23, 10], [22, 25, 9], [-6, 30, 7], [31, 17, 6]]) art(x, y, w, 1, '#7cc4f2');
  for (const [x, y, w] of [[-2, -8, 9], [24, -5, 8]]) {
    art(x, y, w, 2, '#fff3e6');
    art(x + 2, y - 1, w - 4, 1, '#fff3e6');
  }

  for (const [x, y, w, h, color] of rects) {
    art(x, y, w, h, color);
    if (!safe) continue;
    for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
      const distance = Math.hypot(ox + cx * scale - size / 2, oy + cy * scale - size / 2);
      if (distance > size * 0.4) throw new Error(`Maskable icon: fish leaves the safe zone at ${cx},${cy}`);
    }
  }
  return png(size, rgb);
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  const crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** An opaque 8-bit RGB PNG. */
function png(size, rgb) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const rows = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) rgb.copy(rows, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
for (const [name, ...args] of [
  ['icon-192.png', 192, 5],
  ['icon-512.png', 512, 14],
  ['icon-maskable-512.png', 512, 10, true],
  ['apple-touch-icon.png', 180, 5],
  ['favicon.png', 32, 1],
]) {
  writeFileSync(new URL(name, OUT), icon(...args));
}
