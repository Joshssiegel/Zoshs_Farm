import type { Paint } from '../scenes/pixels';
import type { BuildingId } from '../world/map';
import { cached, dark, ellipse, light, lump, makeSprite, type Sprite } from './sprite';

interface Plan {
  /** In tiles. */
  wide: number;
  wall: string;
  roof: string;
  door: string;
  /** Timber beams, a striped awning, or a chimney. */
  beams?: boolean;
  awning?: string;
  chimney?: boolean;
  tower?: boolean;
  sign?: 'cup' | 'anvil' | 'fish' | 'saw' | 'bird';
  snow?: boolean;
  lights?: boolean;
  storeys?: 1 | 2;
}

const PLANS: Readonly<Record<BuildingId, Plan>> = {
  hall: { wide: 7, wall: '#f3dfc0', roof: '#7a3b52', door: '#8a4a3a', beams: true, tower: true, storeys: 2 },
  cafe: { wide: 5, wall: '#f7e6cf', roof: '#c4574f', door: '#6fae7f', awning: '#e8647c', chimney: true, sign: 'cup' },
  smithy: { wide: 5, wall: '#b3a9b5', roof: '#4a4e78', door: '#6b4226', beams: true, chimney: true, sign: 'anvil' },
  fishmonger: { wide: 5, wall: '#dcecf2', roof: '#3d7fa8', door: '#e8b04f', awning: '#4f9fcb', sign: 'fish' },
  carpenter: { wide: 5, wall: '#e6bd8a', roof: '#6a8a4a', door: '#8a4a3a', beams: true, sign: 'saw' },
  aviary: { wide: 5, wall: '#efe3f3', roof: '#8a6bb0', door: '#4f8a6b', chimney: false, sign: 'bird' },
  cottageA: { wide: 5, wall: '#fbe8c6', roof: '#d98a3e', door: '#4f8fb5', chimney: true },
  cottageB: { wide: 5, wall: '#e9d3c0', roof: '#4f8a6b', door: '#b23f5c', chimney: true },
};

const HOMES: readonly (Plan | null)[] = [
  null,
  { wide: 5, wall: '#e9c79a', roof: '#a9483f', door: '#6b4226', beams: true },
  { wide: 5, wall: '#fbe8c6', roof: '#a9483f', door: '#46a36b', beams: true, chimney: true, storeys: 2 },
  { wide: 7, wall: '#fbe8c6', roof: '#a9483f', door: '#46a36b', beams: true, chimney: true, storeys: 2, lights: true, tower: true },
];

export function drawWindow(p: Paint, x: number, y: number): void {
  p(x - 1, y - 1, 10, 11, '#8a5a3a');
  p(x, y, 8, 8, '#ffe08a');
  p(x, y, 8, 3, '#fff0b8');
  p(x + 3, y, 1, 8, '#8a5a3a');
  p(x, y + 4, 8, 1, '#8a5a3a');
  p(x - 2, y + 9, 12, 2, '#fff6dc');
}

function drawSignIcon(p: Paint, sign: NonNullable<Plan['sign']>, x: number, y: number): void {
  p(x, y - 2, 1, 2, '#33203f');
  p(x + 10, y - 2, 1, 2, '#33203f');
  p(x - 1, y, 13, 10, '#6b4226');
  p(x, y + 1, 11, 8, '#fbe8c6');
  const ink = '#6b4226';
  if (sign === 'cup') {
    p(x + 2, y + 3, 5, 4, '#e5484d');
    p(x + 7, y + 4, 2, 2, '#e5484d');
    p(x + 3, y + 1, 1, 1, ink);
    p(x + 5, y + 1, 1, 1, ink);
  } else if (sign === 'anvil') {
    p(x + 2, y + 3, 7, 2, '#4a4e78');
    p(x + 4, y + 5, 3, 1, '#4a4e78');
    p(x + 3, y + 6, 5, 1, '#4a4e78');
  } else if (sign === 'fish') {
    ellipse(p, x + 4, y + 4.5, 3, 2, '#3d7fa8');
    p(x + 7, y + 3, 1, 3, '#3d7fa8');
    p(x + 8, y + 2, 1, 5, '#3d7fa8');
  } else if (sign === 'saw') {
    p(x + 2, y + 4, 5, 2, '#a9a5b3');
    for (let i = 0; i < 5; i += 2) p(x + 2 + i, y + 6, 1, 1, '#a9a5b3');
    p(x + 7, y + 3, 2, 4, '#c4574f');
  } else {
    ellipse(p, x + 5, y + 5, 3, 2, '#8a6bb0');
    p(x + 7, y + 2, 2, 2, '#8a6bb0');
    p(x + 9, y + 3, 1, 1, '#ffb648');
  }
}

/** Overhang of the roof past the walls on each side. */
const EAVE = 5;

function drawHouse(p: Paint, plan: Plan, w: number, h: number): void {
  const left = EAVE + 1;
  const right = w - EAVE - 1;
  const base = h - 2;
  const storeys = plan.storeys ?? 1;
  const wallH = storeys === 2 ? 42 : 27;
  const top = base - wallH;
  const mid = Math.floor(w / 2);
  const { wall, roof } = plan;

  if (plan.chimney) {
    p(right - 17, 6, 9, 24, '#a9786a');
    for (let y = 8; y < 28; y += 4) p(right - 17 + ((y / 4) % 2) * 4, y, 4, 1, '#8a5a50');
    p(right - 18, 4, 11, 3, '#c79a8a');
  }

  // Walls, with shade under the eaves.
  p(left, top, right - left, wallH, wall);
  p(left, top, right - left, 5, dark(wall, 0.22));
  p(right - 4, top, 4, wallH, dark(wall, 0.1));
  for (let y = top + 9; y < base - 6; y += 7) for (let x = left + 3 + (y % 2) * 9; x < right - 6; x += 19) p(x, y, 4, 1, dark(wall, 0.08));
  p(left, base - 4, right - left, 4, '#a39aa8');
  for (let x = left; x < right; x += 6) p(x, base - 4, 1, 4, '#847b8c');
  if (plan.beams) {
    const beam = '#8a5a3a';
    p(left, top, 3, wallH, beam);
    p(right - 3, top, 3, wallH, beam);
    if (storeys === 2) p(left, base - 24, right - left, 3, beam);
  }

  // Roof: rows of rounded shingles, narrowing to the ridge.
  const roofH = Math.min(top + 6, 34);
  const rt = top + 6 - roofH;
  for (let r = 0; r < roofH; r++) {
    const inset = Math.round(((roofH - r) / roofH) * 10);
    const y = rt + r;
    p(inset, y, w - inset * 2, 1, r % 5 === 4 ? dark(roof, 0.3) : r % 5 === 0 ? light(roof, 0.22) : roof);
    if (r % 5 !== 4) for (let x = inset + (Math.floor(r / 5) % 2 ? 3 : 7); x < w - inset - 1; x += 8) p(x, y, 1, 1, dark(roof, 0.2));
  }
  p(10, rt - 1, w - 20, 3, light(roof, 0.3));
  p(0, top + 5, w, 2, dark(roof, 0.4));
  // A dusting of snow along the ridge.
  for (let x = 9; x < w - 12; x += 1) {
    const depth = 2 + ((x * 7) % 5 < 2 ? 1 : 0) + (Math.sin(x / 5) > 0.3 ? 1 : 0);
    p(x, rt - 2, 1, depth, '#f6faff');
  }

  if (plan.tower) {
    // A gable over the door, with a round window.
    const gw = 30;
    for (let r = 0; r < 18; r++) p(mid - (gw / 2) * (r / 18), top - 16 + r, gw * (r / 18) + 1, 1, r > 14 ? dark(roof, 0.3) : light(roof, 0.12));
    for (let r = 0; r < 13; r++) p(mid - 11 * (r / 13), top - 9 + r, 22 * (r / 13) + 1, 1, wall);
    ellipse(p, mid, top - 1, 4, 4, '#8a5a3a');
    ellipse(p, mid, top - 1, 3, 3, '#ffe08a');
    p(mid, top - 4, 1, 7, '#8a5a3a');
    p(mid - 3, top - 1, 7, 1, '#8a5a3a');
  }

  // Door.
  const dh = 18;
  p(mid - 7, base - dh - 2, 15, dh + 2, '#6b4226');
  p(mid - 5, base - dh, 11, dh, plan.door);
  p(mid - 5, base - dh, 11, 2, light(plan.door, 0.3));
  for (const x of [mid - 2, mid + 2]) p(x, base - dh + 2, 1, dh - 2, dark(plan.door, 0.2));
  p(mid + 3, base - 9, 2, 2, '#ffd166');
  p(mid - 8, base - 1, 17, 2, '#c9c5cf');
  // A wreath, because it is that time of year here.
  ellipse(p, mid, base - dh + 6, 3, 3, '#3f8658');
  ellipse(p, mid, base - dh + 6, 1, 1, plan.door);
  p(mid - 1, base - dh + 8, 3, 1, '#e5484d');

  const windows = plan.wide >= 7 ? [left + 8, left + 25, right - 33, right - 16] : [left + 8, right - 16];
  for (const x of windows) {
    drawWindow(p, x, base - 19);
    if (storeys === 2) drawWindow(p, x, base - 37);
  }
  if (storeys === 2 && !plan.tower) drawWindow(p, mid - 4, base - 37);

  if (plan.awning) {
    for (let x = left - 2; x < right + 2; x++) {
      const stripe = Math.floor((x - left) / 5) % 2 ? '#fff6dc' : plan.awning;
      p(x, base - 27, 1, 6, stripe);
      p(x, base - 21, 1, Math.floor((x - left) / 5) % 2 ? 1 : 2, dark(stripe, 0.12));
    }
  }
  if (plan.sign) drawSignIcon(p, plan.sign, right - 13, base - 40 + (plan.awning ? 0 : 8));
  if (plan.lights) for (let x = 3, i = 0; x < w - 4; x += 6, i++) {
    p(x, top + 7 + (i % 2), 2, 2, ['#ffd166', '#e8647c', '#8ecae6', '#7cc77a'][i % 4]!);
  }
}

function drawTent(p: Paint): void {
  const cx = 28;
  const base = 38;
  for (let r = 0; r < 34; r++) {
    const half = 2 + r * 0.72;
    const y = base - 34 + r;
    p(cx - half, y, half * 2, 1, '#f2c879');
    p(cx + half * 0.35, y, half * 0.65, 1, '#d9a552');
    p(cx - half, y, 2, 1, '#fbe3ab');
  }
  // Patches, a flap, and a flag.
  p(cx - 15, base - 12, 7, 6, '#8ecae6');
  p(cx - 14, base - 11, 5, 1, '#c2e6f6');
  p(cx + 11, base - 9, 6, 5, '#e8647c');
  for (let r = 0; r < 20; r++) p(cx - r * 0.34, base - 20 + r, r * 0.68 + 1, 1, '#5b3a4f');
  for (let r = 0; r < 20; r++) p(cx + r * 0.34, base - 20 + r, 2, 1, '#fbe3ab');
  p(cx - 1, base - 37, 2, 5, '#6b4226');
  p(cx + 1, base - 37, 7, 4, '#e5484d');
  p(cx - 27, base - 1, 4, 2, '#6b4226');
  p(cx + 24, base - 1, 4, 2, '#6b4226');
}

const house = (plan: Plan): Sprite => {
  const w = plan.wide * 16 + EAVE * 2 + 2;
  const h = plan.storeys === 2 ? 88 : 66;
  return makeSprite(w, h, (p) => drawHouse(p, plan, w, h), { ax: Math.floor(w / 2), ay: h - 1 });
};

export const buildingSprite = cached((id: BuildingId): Sprite => house(PLANS[id]));

export const homeSprite = cached((tier: number): Sprite => {
  const plan = HOMES[tier];
  return plan ? house(plan) : makeSprite(57, 42, (p) => drawTent((x, y, w, h, c) => p(x, y + 1, w, h, c)), { ax: 28, ay: 40 });
});

/** The big festive tree in the square. `lit` once the lanterns are back. */
export const bigTreeSprite = cached((lit: boolean): Sprite =>
  makeSprite(70, 104, (p) => {
    const cx = 34;
    p(cx - 5, 84, 10, 16, '#7d5236');
    p(cx + 2, 84, 3, 16, '#5f3d2a');
    const ramp = ['#24574a', '#2f6f56', '#418a63', '#63a877', '#8cc48f'];
    for (let i = 0; i < 5; i++) {
      const y = 80 - i * 15;
      const reach = 30 - i * 5.4;
      const balls = [];
      for (let k = -2; k <= 2; k++) balls.push({ x: cx + (k * reach) / 2.6, y: y - Math.abs(k) * -1.5, r: reach / 2.6 + 3 });
      lump(p, balls, ramp, 0.25, 0.85);
      lump(p, [{ x: cx - reach * 0.35, y: y - reach / 3.2 - 3, r: 4 }, { x: cx + reach * 0.3, y: y - reach / 3.2 - 2, r: 5 }], ['#dfe9f6', '#ffffff'], 0.05, 0.5);
    }
    const colours = lit ? ['#fff3b8', '#ffd166', '#ff9ab0', '#a5e6ff'] : ['#e5484d', '#ffd166', '#8ecae6', '#e8647c'];
    let n = 0;
    for (let i = 0; i < 5; i++) for (let x = -24 + i * 4.5; x <= 24 - i * 4.5; x += 8) {
      const y = 86 - i * 15 + Math.round(Math.cos(x / 10) * 3);
      p(cx + x, y, 3, 3, colours[n++ % 4]!);
      p(cx + x, y, 1, 1, '#ffffff');
    }
    // The star.
    const gold = lit ? '#fff3b8' : '#ffd166';
    p(cx - 1, 1, 2, 12, gold);
    p(cx - 6, 5, 12, 3, gold);
    p(cx - 4, 8, 8, 3, gold);
    p(cx - 5, 11, 3, 2, gold);
    p(cx + 2, 11, 3, 2, gold);
  }, { ax: 34, ay: 101 }),
);
