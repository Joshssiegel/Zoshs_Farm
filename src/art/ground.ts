import { hash2 } from '../logic/random';
import { biomeAt, T, terrainAt, TILE, type GameMap, type Terrain } from '../world/map';
import { canvasPaint, type Paint } from '../scenes/pixels';
import { drawWindow } from './buildings';
import { contextOf, newCanvas } from './sprite';

/** The ground is painted in squares of this many pixels, each once, the first time it is seen. */
export const CHUNK = 128;
/** How far edges look for their neighbours. */
const MARGIN = 8;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Soft noise from 0 to 1, with blobs about `size` pixels across. */
function noise(x: number, y: number, size: number, salt: number): number {
  const gx = Math.floor(x / size);
  const gy = Math.floor(y / size);
  const fx = smooth(x / size - gx);
  const fy = smooth(y / size - gy);
  const top = hash2(gx, gy, salt) * (1 - fx) + hash2(gx + 1, gy, salt) * fx;
  const bottom = hash2(gx, gy + 1, salt) * (1 - fx) + hash2(gx + 1, gy + 1, salt) * fx;
  return top * (1 - fy) + bottom * fy;
}

const built = (t: Terrain) => t === T.plank || t === T.floor || t === T.wall || t === T.void;

/** The terrain of one pixel. Natural edges wander a few pixels off the grid, so they look grown. */
function terrainOfPixel(map: GameMap, x: number, y: number): Terrain {
  const exact = terrainAt(map, Math.floor(x / TILE), Math.floor(y / TILE));
  if (map.id === 'house' || built(exact)) return exact;
  const wx = x + (noise(x, y, 9, 11) - 0.5) * 11;
  const wy = y + (noise(x, y, 9, 12) - 0.5) * 11;
  const near = terrainAt(map, Math.floor(wx / TILE), Math.floor(wy / TILE));
  return built(near) ? exact : near;
}

function plainColor(t: Terrain, x: number, y: number): string {
  const speck = hash2(x >> 1, y, 3);
  const patch = noise(x, y, 34, 21);
  switch (t) {
    case T.grass:
      if (speck < 0.03) return '#79b768';
      if (speck > 0.975) return '#aadd90';
      return patch > 0.55 ? '#8dc977' : '#96d080';
    case T.forest:
      if (speck < 0.045) return '#58925a';
      if (speck > 0.985) return '#d99a55';
      return patch > 0.5 ? '#6cab69' : '#74b46f';
    case T.snow:
      if (speck < 0.018) return '#cbd9ee';
      if (speck > 0.985) return '#ffffff';
      return patch > 0.52 ? '#e6eef9' : '#eff5fc';
    case T.path:
      if (speck < 0.035) return '#c99f6e';
      if (speck > 0.965) return '#f0d3a8';
      return patch > 0.5 ? '#dfb886' : '#e5c191';
    case T.sand:
      if (speck < 0.02) return '#dcc287';
      if (speck > 0.985) return '#fff3cf';
      return patch > 0.5 ? '#f0dba6' : '#f5e3b5';
    case T.cobble: {
      // Rounded stones in staggered rows.
      const row = Math.floor(y / 6);
      const cx = x + (row % 2) * 4;
      const col = Math.floor(cx / 8);
      const ix = cx - col * 8;
      const iy = y - row * 6;
      if (ix === 0 || iy === 0 || ((ix === 1 || ix === 7) && (iy === 1 || iy === 5))) return '#b3a3a4';
      const tint = hash2(col, row, 5);
      if (iy === 1) return tint > 0.5 ? '#e6dad2' : '#dccfca';
      return tint < 0.33 ? '#cabbb7' : tint < 0.72 ? '#d6c8c2' : '#cfc3c4';
    }
    case T.water:
      return patch > 0.6 ? '#4596d3' : patch < 0.3 ? '#57a9e2' : '#4c9fdb';
    default:
      return '#1d2150';
  }
}

const isLand = (t: Terrain) => t !== T.water;

function paintNature(p: Paint, map: GameMap, ox: number, oy: number): void {
  const side = CHUNK + MARGIN * 2;
  const around = new Uint8Array(side * side);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) around[y * side + x] = terrainOfPixel(map, ox + x - MARGIN, oy + y - MARGIN);
  const at = (x: number, y: number) => around[(y + MARGIN) * side + x + MARGIN] as Terrain;

  for (let y = 0; y < CHUNK; y++) {
    for (let x = 0; x < CHUNK; x++) {
      const t = at(x, y);
      const wx = ox + x;
      const wy = oy + y;
      let color = '';
      if (t === T.water) {
        // The bank, then a line of foam below it.
        for (let d = 1; d <= 6 && !color; d++) {
          const above = at(x, y - d);
          if (!isLand(above) || above === T.plank) continue;
          const snowy = above === T.snow;
          color = d <= 3 ? (snowy ? (d === 1 ? '#c6d6ec' : '#9db7d9') : above === T.sand ? '#d9bd82' : d === 1 ? '#7a9a58' : '#a07a55') : d === 4 ? '#c4e9fb' : d === 6 ? '#6bb8ea' : '';
          break;
        }
        if (!color && [at(x - 1, y), at(x + 1, y), at(x, y + 1), at(x, y + 2)].some((n) => isLand(n) && n !== T.plank)) color = '#a5daf6';
        if (!color && [1, 2, 3, 4].some((d) => at(x, y - d) === T.plank)) color = '#2f74ad';
      } else if (t === T.plank) {
        const ix = wx % 8;
        const wateryBelow = at(x, y + 1) === T.water || at(x, y + 2) === T.water;
        if (wateryBelow) color = '#7a4e2c';
        else if (ix === 0) color = '#8f5f38';
        else if (at(x, y - 1) === T.water) color = '#e0b27c';
        else color = hash2(Math.floor(wx / 8), Math.floor(wy / 32), 8) > 0.5 ? '#bd8653' : '#c8925e';
        if (!wateryBelow && (wy % 32 === 0 || (ix === 4 && wy % 16 === 3))) color = '#8f5f38';
      } else {
        const below = at(x, y + 1);
        const above = at(x, y - 1);
        if (t === T.snow && (below !== T.snow || at(x, y + 2) !== T.snow) && below !== T.plank) color = '#c6d6ec';
        else if ((t === T.path || t === T.sand || t === T.cobble) && above !== t && above !== T.water && above !== T.plank) color = t === T.cobble ? '#a08f92' : '#c39a69';
        else if ((t === T.grass || t === T.forest) && (below === T.path || below === T.cobble || below === T.sand)) color = '#74b062';
        else if ((t === T.grass || t === T.forest) && at(x, y + 3) === T.path && hash2(wx, 0, 4) < 0.25) color = '#74b062';
      }
      p(x, y, 1, 1, color || plainColor(t, wx, wy));
    }
  }

  // Small things that only decorate, one to a tile.
  for (let ty = Math.floor(oy / TILE) - 1; ty <= (oy + CHUNK) / TILE; ty++) {
    for (let tx = Math.floor(ox / TILE) - 1; tx <= (ox + CHUNK) / TILE; tx++) {
      const t = terrainAt(map, tx, ty);
      if (![terrainAt(map, tx + 1, ty), terrainAt(map, tx - 1, ty), terrainAt(map, tx, ty + 1), terrainAt(map, tx, ty - 1)].every((n) => n === t)) continue;
      const r = hash2(tx, ty, 31);
      const x = tx * TILE - ox + 3 + Math.floor(hash2(tx, ty, 32) * 9);
      const y = ty * TILE - oy + 3 + Math.floor(hash2(tx, ty, 33) * 9);
      if (t === T.grass && r < 0.1) flower(p, x, y, ['#fff6dc', '#f7a8bd', '#ffd97a', '#c4b0f0'][Math.floor(r * 40)]!);
      else if ((t === T.grass || t === T.forest) && r < 0.28) tuft(p, x, y, t === T.grass ? '#6fae5f' : '#4f8a52');
      else if (t === T.forest && r < 0.33) toadstool(p, x, y);
      else if (t === T.sand && r < 0.07) shell(p, x, y);
      else if (t === T.snow && r < 0.05) {
        p(x, y, 5, 1, '#a98a72');
        p(x + 2, y - 2, 1, 2, '#a98a72');
      } else if (t === T.water && r < 0.05 && biomeAt(tx, ty) === 'meadow') lily(p, x, y);
    }
  }
}

function flower(p: Paint, x: number, y: number, color: string): void {
  p(x, y + 1, 1, 3, '#5f9c55');
  p(x - 1, y, 3, 1, color);
  p(x, y - 1, 1, 3, color);
  p(x, y, 1, 1, '#f2a94f');
}

function tuft(p: Paint, x: number, y: number, color: string): void {
  p(x, y, 1, 3, color);
  p(x + 2, y - 1, 1, 4, color);
  p(x + 4, y, 1, 3, color);
}

function toadstool(p: Paint, x: number, y: number): void {
  p(x + 1, y + 2, 2, 2, '#fff1d6');
  p(x, y, 4, 2, '#d9534a');
  p(x + 1, y, 1, 1, '#ffffff');
}

function shell(p: Paint, x: number, y: number): void {
  p(x, y + 1, 4, 2, '#f7b9a8');
  p(x + 1, y, 2, 1, '#f7b9a8');
  p(x + 1, y + 1, 1, 2, '#e08f80');
}

function lily(p: Paint, x: number, y: number): void {
  p(x, y, 7, 4, '#5aa364');
  p(x + 1, y - 1, 5, 6, '#5aa364');
  p(x + 4, y + 1, 3, 1, '#4c9fdb');
  p(x + 2, y, 2, 2, '#fde0e6');
}

/** Wallpaper, windows and floorboards. The colours change with each home. */
const ROOMS = [
  { paper: '#c99a6b', stripe: '#bd8c5d', floor: '#d9ab74', line: '#c4935f' },
  { paper: '#a9cfc0', stripe: '#9cc4b4', floor: '#d2a06c', line: '#bb8856' },
  { paper: '#f0c4b0', stripe: '#e8b7a2', floor: '#c99263', line: '#b07c50' },
] as const;

function paintRoom(p: Paint, map: GameMap, ox: number, oy: number): void {
  const room = ROOMS[map.w < 10 ? 0 : map.w < 14 ? 1 : 2]!;
  const wallBottom = 2 * TILE;
  for (let y = 0; y < CHUNK; y++) {
    for (let x = 0; x < CHUNK; x++) {
      const wx = ox + x;
      const wy = oy + y;
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      const t = terrainAt(map, tx, ty);
      let color: string;
      if (t === T.wall) {
        color = wy < 3 ? '#8a5a3a' : wy > wallBottom - 5 ? (wy > wallBottom - 2 ? '#6b4226' : '#fff1d6') : Math.floor(wx / 6) % 2 ? room.paper : room.stripe;
        if (wy >= 3 && wy <= wallBottom - 5 && wx % 12 === 3 && wy % 8 === 4) color = '#fff1d6';
      } else if (t === T.floor) {
        const board = Math.floor(wy / 8);
        const seam = (wx + (board % 3) * 21) % 48 === 0;
        color = wy % 8 === 7 || seam ? room.line : hash2(Math.floor((wx + (board % 3) * 21) / 48), board, 6) > 0.6 ? mixFloor(room.floor) : room.floor;
        if (wy < wallBottom + 3) color = room.line;
        if (tx === map.door.x && ty === map.door.y) color = wy % 16 < 2 ? '#fff6dc' : '#c4574f';
      } else {
        // A timber frame round the room, then the dark.
        const edge = [[-3, 0], [3, 0], [0, -3], [0, 3], [3, 3], [-3, 3], [3, -3], [-3, -3]].some(([dx, dy]) => {
          const n = terrainAt(map, Math.floor((wx + dx!) / TILE), Math.floor((wy + dy!) / TILE));
          return n !== T.void;
        });
        color = edge ? '#6b4226' : '#1d2150';
      }
      p(x, y, 1, 1, color);
    }
  }
  for (let tx = 2; tx < map.w - 2; tx += 3) drawWindow(p, tx * TILE + 4 - ox, 9 - oy);
}

const mixFloor = (floor: string) => (floor === '#d9ab74' ? '#d1a26a' : floor === '#d2a06c' ? '#c99763' : '#c0895a');

/** Paints and keeps the ground of a map. */
export function createGround() {
  const chunks = new Map<string, HTMLCanvasElement>();
  return {
    draw(ctx: CanvasRenderingContext2D, map: GameMap, camX: number, camY: number, w: number, h: number): void {
      const wide = map.w * TILE;
      const high = map.h * TILE;
      for (let y = Math.floor(camY / CHUNK) * CHUNK; y < camY + h; y += CHUNK) {
        for (let x = Math.floor(camX / CHUNK) * CHUNK; x < camX + w; x += CHUNK) {
          if (x + CHUNK <= 0 || y + CHUNK <= 0 || x >= wide || y >= high) continue;
          const key = `${map.id}${map.id === 'house' ? map.w : ''}:${x},${y}`;
          let chunk = chunks.get(key);
          if (!chunk) {
            chunk = newCanvas(CHUNK, CHUNK);
            const p = canvasPaint(contextOf(chunk));
            if (map.id === 'house') paintRoom(p, map, x, y);
            else paintNature(p, map, x, y);
            chunks.set(key, chunk);
          }
          ctx.drawImage(chunk, x - camX, y - camY);
        }
      }
    },
  };
}
