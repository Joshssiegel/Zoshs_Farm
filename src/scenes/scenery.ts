import type { Water } from '../logic/fish';
import { CAST_SECONDS, type Fishing } from '../logic/fishing';
import { anglerPose, drawAnglers, drawRodHand, ROD_BASE } from './anglers';
import { line, type Paint } from './pixels';

export const GRID_WIDTH = 90;
export const GRID_HEIGHT = 160;

/** The rod's resting tip, and where the bobber floats. */
const ROD_TIP = { x: 57, y: 95 };
const BOBBER_Y = 113;

/** The part of the cast spent swinging the rod back before the line is let go. */
const WINDUP = 0.35;
const SPLASH_SECONDS = 0.3;

/** The far bank, which is how you can tell the waters apart. */
function drawFarBank(b: Paint, night: boolean, place: Water): void {
  if (place === 'pond') {
    const trees = night ? '#24405a' : '#4f8a6b';
    for (let i = 0; i < 90; i += 6) {
      const h = 8 + ((i * 7) % 9);
      b(i, 60 - h, 6, h, trees);
      b(i + 2, 57 - h, 2, 3, trees);
    }
    b(62, 43, 18, 14, night ? '#6c5a6e' : '#e9c79a');
    for (let i = 0; i < 8; i++) b(60 + i, 42 - i, 22 - 2 * i, 1, '#a9483f');
    b(68, 49, 5, 8, '#6b4226');
    b(64, 46, 3, 3, '#ffe066');
  } else if (place === 'river') {
    // The roofs of Mistletoe Hollow.
    b(0, 50, 90, 8, night ? '#2b4a52' : '#7fb56c');
    for (const [x, w, h, wall, roof] of [[4, 16, 11, '#f7e6cf', '#c4574f'], [24, 20, 15, '#f3dfc0', '#7a3b52'], [48, 15, 10, '#dcecf2', '#3d7fa8'], [68, 17, 12, '#efe3f3', '#8a6bb0']] as const) {
      b(x, 54 - h, w, h, night ? '#6c5a6e' : wall);
      for (let i = 0; i < 7; i++) b(x - 2 + i, 53 - h - i, w + 4 - 2 * i, 1, roof);
      b(x + 3, 57 - h, 3, 3, '#ffe066');
      b(x + w - 6, 57 - h, 3, 3, '#ffe066');
      b(x + w / 2 - 2, 48, 4, 6, '#6b4226');
    }
  } else {
    // Snowy peaks and pines.
    for (const [x, h] of [[18, 26], [50, 34], [78, 24]] as const) {
      for (let i = 0; i < h; i++) b(x - i * 0.9, 57 - h + i, i * 1.8 + 1, 1, i < h * 0.4 ? (night ? '#aab4dc' : '#ffffff') : night ? '#4a5590' : '#a9bfe0');
    }
    b(0, 54, 90, 4, night ? '#8f9cc9' : '#eef5fc');
    for (let i = 1; i < 90; i += 9) {
      const h = 9 + ((i * 5) % 7);
      for (let r = 0; r < h; r++) b(i + 3 - (r * 3) / h, 56 - h + r, 1 + (r * 6) / h, 1, r < 3 ? '#ffffff' : night ? '#24405a' : '#37717a');
    }
  }
}

function drawScenery(b: Paint, now: number, night: boolean, place: Water): void {
  b(0, 0, 90, 60, night ? '#1d2150' : '#ffc9a9');
  b(0, 0, 90, 24, night ? '#171a40' : '#f7b0b8');
  if (night) {
    b(66, 22, 8, 8, '#fdf0c2');
    for (const [x, y] of [[10, 28], [28, 20], [45, 33], [82, 40], [16, 44]] as const) b(x, y, 1, 1, '#fff');
  } else {
    for (const [x, y, w] of [[8, 28, 18], [56, 22, 22]] as const) {
      b(x, y, w, 4, '#fff3e6');
      b(x + 4, y - 3, w - 10, 3, '#fff3e6');
    }
  }
  drawFarBank(b, night, place);
  // Water.
  b(0, 57, 90, 103, night ? '#20356b' : '#2f7fc1');
  for (const [x, y] of [[6, 66], [60, 72], [30, 85], [70, 110], [12, 135], [50, 145]] as const) {
    b(x + Math.sin(now + y) * 3, y, 10, 1, night ? '#6f86c9' : '#7cc4f2');
  }
  // Dock.
  b(0, 122, 48, 8, '#9a6235');
  for (let i = 0; i < 48; i += 8) b(i, 122, 1, 8, '#6e4222');
  b(4, 130, 4, 16, '#6e4222');
  b(38, 130, 4, 16, '#6e4222');
}

function drawRod(b: Paint, tipX: number, tipY: number): void {
  line(b, ROD_BASE.x, ROD_BASE.y, tipX, tipY, '#6b4226', 2);
}

function drawBobber(b: Paint, x: number, y: number): void {
  b(x - 2, y, 5, 3, '#e5484d');
  b(x - 2, y + 3, 5, 2, '#fff');
}

const lerp = (a: number, to: number, p: number) => a + (to - a) * p;

/** The rod whips back, then the bobber flies out in an arc and drops to its spot. */
function drawCast(b: Paint, progress: number): void {
  const back = { x: 42, y: 91 };
  if (progress < WINDUP) {
    const p = progress / WINDUP;
    const x = lerp(ROD_TIP.x, back.x, p);
    const y = lerp(ROD_TIP.y, back.y, p);
    drawRod(b, x, y);
    line(b, x, y, x, y + 8, '#fff');
    drawBobber(b, x, y + 8);
    return;
  }
  const p = (progress - WINDUP) / (1 - WINDUP);
  const swing = Math.min(1, p * 2.5);
  const tipX = lerp(back.x, ROD_TIP.x, swing);
  const tipY = lerp(back.y, ROD_TIP.y, swing) - Math.sin(swing * Math.PI) * 6;
  const x = lerp(back.x, ROD_TIP.x, p) + Math.sin(p * Math.PI) * 20;
  const y = lerp(back.y + 8, BOBBER_Y, p) - Math.sin(p * Math.PI) * 30;
  drawRod(b, tipX, tipY);
  line(b, tipX, tipY, x, y, '#fff');
  drawBobber(b, x, y);
}

/** The rod, and whatever is on the end of the line. */
function drawTackle(b: Paint, fishing: Fishing, now: number): void {
  if (fishing.phase === 'casting') {
    drawCast(b, fishing.t / CAST_SECONDS);
    return;
  }
  drawRod(b, ROD_TIP.x, ROD_TIP.y);
  if (fishing.phase !== 'waiting' && fishing.phase !== 'bite' && fishing.phase !== 'minigame') return;
  const bob = fishing.phase === 'waiting' ? Math.sin(now * 3) : Math.sin(now * 18) * 2;
  for (let y = ROD_TIP.y; y < BOBBER_Y + bob; y++) b(ROD_TIP.x, y, 1, 1, '#fff');
  drawBobber(b, ROD_TIP.x, BOBBER_Y + bob);
  if (fishing.phase === 'waiting' && fishing.t < SPLASH_SECONDS) {
    const spread = 4 + (fishing.t / SPLASH_SECONDS) * 5;
    for (const side of [-1, 1]) {
      b(ROD_TIP.x + side * spread, BOBBER_Y + 3 - (spread - 4) * 0.6, 1, 1, '#fff');
      b(ROD_TIP.x + side * (spread - 1), BOBBER_Y + 5, 2, 1, '#fff');
    }
  }
  if (fishing.phase === 'bite') {
    b(56, 86, 3, 7, '#ffe066');
    b(56, 95, 3, 2, '#ffe066');
  }
}

/** The whole pond, without the mini-game meters. `now` is in seconds. */
export function drawPond(paint: Paint, fishing: Fishing, now: number, night: boolean, reducedMotion: boolean, place: Water): void {
  drawScenery(paint, now, night, place);
  drawAnglers(paint, night, anglerPose(now, fishing.phase === 'minigame', reducedMotion));
  drawTackle(paint, fishing, now);
  drawRodHand(paint, night);
  if (place !== 'lake' || reducedMotion) return;
  for (let i = 0; i < 22; i++) paint((i * 37 + Math.sin(now * 0.8 + i) * 5 + 90) % 90, (i * 53 + now * (9 + (i % 4) * 3)) % 160, 1, 1, '#ffffff');
}
