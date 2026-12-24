import { CAST_SECONDS, type Fishing } from '../logic/fishing';
import { line, type Paint } from './pixels';

export const GRID_WIDTH = 90;
export const GRID_HEIGHT = 160;

/** The bottom-left pixel of the rod, its resting tip, and where the bobber floats. */
const ROD_BASE = { x: 36, y: 116 };
const ROD_TIP = { x: 57, y: 95 };
const BOBBER_Y = 113;

/** The part of the cast spent swinging the rod back before the line is let go. */
const WINDUP = 0.35;
const SPLASH_SECONDS = 0.3;

function drawScenery(b: Paint, now: number, night: boolean): void {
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
  // Treeline and cabin.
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

function drawAnglers(b: Paint, night: boolean): void {
  for (const [x, coat, hat] of [[6, '#e8647c', '#ffd166'], [23, '#46a36b', '#8ecae6']] as const) {
    b(x + 2, 111, 10, 12, coat);
    b(x, 113, 2, 7, coat);
    b(x + 12, 113, 2, 7, coat);
    b(x + 3, 104, 8, 8, '#5a3a22');
    b(x + 2, 103, 10, 3, hat);
    b(x + 4, 99, 6, 4, hat);
  }
  if (night) {
    b(43, 117, 4, 5, '#ffd36b');
    b(36, 110, 18, 18, 'rgba(255, 211, 107, 0.18)');
  }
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
  const back = { x: 28, y: 93 };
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
export function drawPond(paint: Paint, fishing: Fishing, now: number, night: boolean): void {
  drawScenery(paint, now, night);
  drawAnglers(paint, night);
  drawTackle(paint, fishing, now);
}
