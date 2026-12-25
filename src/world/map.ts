import type { Biome } from '../logic/birds';
import { HOME_TIERS } from '../logic/crafting';
import type { Water } from '../logic/fish';
import { hash2 } from '../logic/random';
import type { NpcId } from '../logic/townsfolk';

/** Everything about the world that never changes: ground, buildings, and where things grow. */

export const TILE = 16;
export type MapId = 'valley' | 'house';

export const T = { grass: 0, forest: 1, snow: 2, path: 3, cobble: 4, sand: 5, water: 6, plank: 7, floor: 8, wall: 9, void: 10 } as const;
export type Terrain = (typeof T)[keyof typeof T];

export type NodeKind = 'tree' | 'pine' | 'frostpine' | 'rock' | 'bush' | 'crystal';

/** Something to gather. It covers one tile and grows back. */
export interface NodeDef {
  id: string;
  kind: NodeKind;
  x: number;
  y: number;
}

export type BuildingId = 'hall' | 'cafe' | 'smithy' | 'fishmonger' | 'carpenter' | 'aviary' | 'cottageA' | 'cottageB';
export type PropKind = BuildingId | 'bigtree' | 'lamp' | 'bench' | 'workbench' | 'mailbox' | 'sign' | 'barrel' | 'crates' | 'well' | 'stall' | 'logs' | 'wildtree' | 'wildpine' | 'wildfrost';

/** Scenery. `x`, `y`, `w`, `h` are the tiles it blocks, with the art standing on the bottom row. */
export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
}

export interface GameMap {
  id: MapId;
  w: number;
  h: number;
  tiles: Uint8Array;
  /** Tiles nothing can ever stand on. */
  solid: Uint8Array;
  props: readonly Prop[];
  nodes: readonly NodeDef[];
  npcs: readonly { id: NpcId; x: number; y: number }[];
  /** Where furniture may go, in tiles. */
  yard: Rect;
  /** Where the way in or out is, in tiles. */
  door: { x: number; y: number };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const inRect = (r: Rect, x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

export const VALLEY_W = 100;
export const VALLEY_H = 88;

/** The home plot. The house stands on its base line, centred, whatever its size. */
export const YARD: Rect = { x: 14, y: 36, w: 17, h: 15 };
const HOUSE_CENTER = 22;
const HOUSE_BASE = 41;
const FOOTPRINT_W = [3, 5, 5, 7] as const;

export function houseFootprint(tier: number): Rect {
  const w = FOOTPRINT_W[tier]!;
  const h = tier === 0 ? 2 : 3;
  return { x: HOUSE_CENTER - (w - 1) / 2, y: HOUSE_BASE - h + 1, w, h };
}

/** The tile in front of the house door. */
export const HOUSE_DOOR = { x: HOUSE_CENTER, y: HOUSE_BASE + 1 };

/** Where the Big Grump sits. */
export const GLADE = { x: 17, y: 12 };

const riverX = (y: number) => 41 + 3 * Math.sin(y / 9) + Math.sin(y / 3.7);
/** The wavy line where the snow starts. */
const snowLine = (x: number) => 25 + 2.5 * Math.sin(x / 7) + 1.5 * Math.sin(x / 3.1);
const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

export function biomeAt(x: number, y: number): Biome {
  if (y < snowLine(x)) return 'frost';
  if (y > 74) return 'shore';
  if (x >= 48 && x <= 82 && y >= 28 && y <= 58) return 'town';
  if (x > 56 && y > 58) return 'forest';
  return 'meadow';
}

export function waterAt(x: number, y: number): Water {
  if (y < 27) return 'lake';
  return x < 32 && y < 72 ? 'pond' : 'river';
}

function buildValley(): GameMap {
  const w = VALLEY_W;
  const h = VALLEY_H;
  const tiles = new Uint8Array(w * h);
  const solid = new Uint8Array(w * h);
  /** Tiles nothing may grow on. */
  const kept = new Uint8Array(w * h);
  const at = (x: number, y: number) => y * w + x;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const keep = (r: Rect) => {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inside(x, y)) kept[at(x, y)] = 1;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const biome = biomeAt(x, y);
      let t: Terrain = biome === 'frost' ? T.snow : biome === 'forest' ? T.forest : T.grass;
      const shore = 79 + Math.sin(x / 6) * 1.2;
      if (y > shore) t = T.sand;
      const lake = inEllipse(x, y, 48, 13, 10, 5.5) || inEllipse(x, y, 55, 11, 6, 4);
      const pond = inEllipse(x, y, 17, 59, 8, 4.5) || inEllipse(x, y, 22, 61, 5, 3.5);
      const river = y >= 16 && Math.abs(x - riverX(y)) < (y > 72 ? 2.6 : 1.9);
      if (lake || pond || river || y > shore + 4) t = T.water;
      tiles[at(x, y)] = t;
    }
  }

  /** Paves a two-tile-wide way through the points, with planks where it crosses water. */
  const pave = (points: readonly (readonly [number, number])[], terrain: Terrain = T.path) => {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1]!;
      const [x1, y1] = points[i]!;
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
      for (let s = 0; s <= steps; s++) {
        const px = Math.round(x0 + ((x1 - x0) * s) / steps);
        const py = Math.round(y0 + ((y1 - y0) * s) / steps);
        for (const [x, y] of [[px, py], [px + 1, py], [px, py + 1], [px + 1, py + 1]] as const) {
          if (!inside(x, y)) continue;
          const i2 = at(x, y);
          if (tiles[i2] === T.water || tiles[i2] === T.plank) tiles[i2] = T.plank;
          else if (tiles[i2] !== T.cobble) tiles[i2] = terrain;
          kept[i2] = 1;
        }
      }
    }
  };
  pave([[22, 43], [31, 44], [52, 44]]); // Home to town.
  pave([[21, 43], [21, 52], [19, 56]]); // Home to its pond.
  pave([[27, 44], [30, 34], [29, 22], [19, 14]]); // Home to the Big Grump's glade.
  pave([[29, 24], [36, 22], [52, 21], [69, 24]]); // Across Frostwood.
  pave([[69, 34], [69, 24], [68, 14]]); // Town to Frostwood.
  pave([[80, 40], [90, 38]]); // Town to the quarry.
  pave([[70, 52], [72, 62], [76, 70], [74, 80]]); // Town through the woods to the shore.
  pave([[28, 45], [31, 58], [34, 68], [50, 70], [74, 70]]); // Home round by the south.
  pave([[34, 68], [30, 79]]); // Down to the western shore.
  pave([[50, 20], [50, 16]]); // The frost lake dock.
  pave([[48, 46], [44, 47]]); // The river dock.

  // The town square and its streets.
  for (let y = 36; y <= 52; y++) {
    for (let x = 50; x <= 80; x++) {
      const corner = Math.min(x - 50, 80 - x) + Math.min(y - 36, 52 - y);
      if (corner >= 2 && (y <= 46 || Math.abs(x - 66) < 8)) {
        tiles[at(x, y)] = T.cobble;
        kept[at(x, y)] = 1;
      }
    }
  }

  const props: Prop[] = [];
  const place = (kind: PropKind, x: number, y: number, pw = 1, ph = 1, text?: string) => {
    props.push(text === undefined ? { kind, x, y, w: pw, h: ph } : { kind, x, y, w: pw, h: ph, text });
    for (let ty = y; ty < y + ph; ty++) for (let tx = x; tx < x + pw; tx++) solid[at(tx, ty)] = 1;
    keep({ x: x - 1, y: y - 1, w: pw + 2, h: ph + 2 });
  };
  place('hall', 62, 32, 7, 4);
  place('cafe', 53, 33, 5, 3);
  place('smithy', 73, 33, 5, 3);
  place('fishmonger', 50, 47, 5, 3);
  place('carpenter', 76, 47, 5, 3);
  place('aviary', 58, 54, 5, 3);
  place('cottageA', 74, 54, 5, 3);
  place('cottageB', 84, 47, 5, 3);
  place('bigtree', 65, 42, 2, 2);
  place('well', 57, 42);
  for (const [x, y] of [[59, 38], [73, 38], [59, 46], [73, 46], [48, 43], [33, 43], [69, 30], [69, 56], [82, 39], [60, 51], [72, 51]] as const) place('lamp', x, y);
  // Clear of the big tree, so it does not hide whoever sits here, or their birds.
  place('bench', 61, 40, 2);
  place('bench', 69, 40, 2);
  place('stall', 56, 48, 3);
  place('barrel', 55, 49);
  place('crates', 74, 49);
  place('barrel', 79, 36);
  place('logs', 74, 47, 2);
  place('workbench', 17, 42, 2);
  place('mailbox', 26, 42);
  place('sign', 32, 46, 1, 1, 'East: Mistletoe Hollow. North: Frostwood. South: the shore.');
  place('sign', 70, 26, 1, 1, 'Frostwood. Scarves recommended.');
  place('sign', 73, 58, 1, 1, 'The Whispering Wood. Grumps ahead. Do not take it personally.');
  place('sign', 83, 41, 1, 1, 'Old quarry. Help yourself.');
  place('sign', 26, 18, 1, 1, 'Glade of the Big Grump. He is not a morning person. Or an evening one.');

  keep({ x: YARD.x, y: YARD.y, w: YARD.w, h: YARD.h });
  keep({ x: GLADE.x - 6, y: GLADE.y - 4, w: 13, h: 9 });

  const npcs = [
    { id: 'maple', x: 66, y: 37 }, { id: 'nana', x: 56, y: 37 }, { id: 'flint', x: 75, y: 37 },
    { id: 'pearl', x: 57, y: 50 }, { id: 'bram', x: 75, y: 51 }, { id: 'wren', x: 62, y: 58 },
    { id: 'pip', x: 63, y: 46 }, { id: 'buddy', x: 22, y: 56 },
  ] as const;
  // Room in front too, so no treetop hides them.
  for (const n of npcs) keep({ x: n.x - 2, y: n.y - 1, w: 5, h: 5 });

  // Things that grow, thicker in the woods, with an unbroken treeline round the edge.
  const nodes: NodeDef[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = at(x, y);
      const t = tiles[i];
      if (t === T.water) {
        solid[i] = 1;
        continue;
      }
      if (solid[i]) continue;
      const biome = biomeAt(x, y);
      const edge = Math.min(x, w - 1 - x, y);
      if (edge < 2) {
        solid[i] = 1;
        const kind = biome === 'frost' ? 'wildfrost' : hash2(x, y, 9) < 0.5 ? 'wildtree' : 'wildpine';
        if (edge === 1 || (x + y) % 2 === 0) props.push({ kind, x, y, w: 1, h: 1 });
        continue;
      }
      if (kept[i] || t === T.plank || t === T.path || t === T.cobble) continue;
      const r = hash2(x, y, 1);
      const pick = hash2(x, y, 2);
      const grow = (kind: NodeKind) => {
        nodes.push({ id: `${x},${y}`, kind, x, y });
        // Room to walk round it.
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]] as const) if (inside(x + dx, y + dy)) kept[at(x + dx, y + dy)] = 1;
      };
      const quarry = inEllipse(x, y, 91, 37, 8, 9);
      if (quarry) {
        if (r < 0.3) grow('rock');
      } else if (biome === 'frost') {
        if (r < 0.13) grow(pick < 0.72 ? 'frostpine' : pick < 0.87 ? 'crystal' : 'rock');
      } else if (biome === 'forest') {
        if (r < 0.2) grow(pick < 0.5 ? 'pine' : pick < 0.84 ? 'tree' : pick < 0.93 ? 'bush' : 'rock');
      } else if (biome === 'shore') {
        if (r < 0.03 && t !== T.sand) grow(pick < 0.6 ? 'tree' : 'bush');
        else if (r < 0.015) grow('rock');
      } else if (r < (biome === 'town' ? 0.03 : 0.06)) {
        grow(pick < 0.52 ? 'tree' : pick < 0.66 ? 'pine' : pick < 0.86 ? 'bush' : 'rock');
      }
    }
  }
  return { id: 'valley', w, h, tiles, solid, props, nodes, npcs, yard: YARD, door: HOUSE_DOOR };
}

/** The room inside the house. Its walls are the top two rows and a one-tile border. */
function buildHouse(tier: number): GameMap {
  const room = HOME_TIERS[tier]!.room!;
  const { w, h } = room;
  const tiles = new Uint8Array(w * h).fill(T.floor);
  const solid = new Uint8Array(w * h);
  const door = { x: Math.floor(w / 2), y: h - 1 };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const isDoor = x === door.x && y === door.y;
      if (isDoor) continue;
      if (y < 2) tiles[y * w + x] = T.wall;
      if (x === 0 || x === w - 1 || y === h - 1) tiles[y * w + x] = T.void;
      if (tiles[y * w + x] !== T.floor) solid[y * w + x] = 1;
    }
  }
  const bed = bedAt(tier);
  for (const y of [bed.y, bed.y + 1]) solid[y * w + bed.x] = 1;
  return { id: 'house', w, h, tiles, solid, props: [], nodes: [], npcs: [], yard: { x: 1, y: 2, w: w - 2, h: h - 3 }, door };
}

/** The top tile of the built-in bed, which is one wide and two tall. */
export function bedAt(tier: number): { x: number; y: number } {
  return { x: HOME_TIERS[tier]!.room!.w - 2, y: 2 };
}

let valley: GameMap | null = null;
const houses = new Map<number, GameMap>();

export function getMap(id: MapId, homeTier: number): GameMap {
  if (id === 'valley') return (valley ??= buildValley());
  const tier = Math.max(1, homeTier);
  let house = houses.get(tier);
  if (!house) houses.set(tier, (house = buildHouse(tier)));
  return house;
}

const nodeIndex = new WeakMap<GameMap, Map<number, NodeDef>>();

/** The node standing on a tile, grown or not. */
export function nodeAt(map: GameMap, x: number, y: number): NodeDef | undefined {
  let index = nodeIndex.get(map);
  if (!index) nodeIndex.set(map, (index = new Map(map.nodes.map((n) => [n.y * map.w + n.x, n]))));
  return index.get(y * map.w + x);
}

export function terrainAt(map: GameMap, x: number, y: number): Terrain {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return T.void;
  return map.tiles[y * map.w + x] as Terrain;
}

let kinds: Map<string, NodeKind> | null = null;

export function mapNodeKind(id: string): NodeKind | undefined {
  kinds ??= new Map(getMap('valley', 0).nodes.map((n) => [n.id, n.kind]));
  return kinds.get(id);
}
