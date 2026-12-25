import { happyFoeSprite, foeSprite, type FoePose } from '../art/foes';
import { newCanvas, type Sprite } from '../art/sprite';
import type { FoeId } from '../logic/quests';

/**
 * Grumps on their way out, all smiles. By the time one cheers up the rules have already let it go, so
 * these are only pictures: nobody can bump into them or bop them.
 */
export interface Cheer {
  kind: FoeId;
  x: number;
  y: number;
  /** Which way it goes when it leaves, or null to stay put if nowhere is clear. */
  way: { x: number; y: number } | null;
  /** When it started, once it has been drawn. */
  since: number | null;
  /** Hearts let go so far. */
  hearts: number;
}

/** Seconds for each part, in this order. Together about two, and longer for the Big Grump. */
const FLASH = 0.1;
const POP = 0.3;
const HOP = 0.36;
const HOPS = 2;
const WIGGLE = 1.3;
const LEAVE = 0.95;
const FADE = 0.45;

const HEART_EVERY = 0.24;
/** How fast one waddles off, in pixels per second. */
const SPEED = 30;
export const CHEER_WALK = SPEED * LEAVE;

export interface CheerLook {
  pose: FoePose;
  /** It still looks as it did when it was bopped. */
  flash: boolean;
  /** From where it was bopped. */
  dx: number;
  dy: number;
  /** Off the ground. */
  up: number;
  /** How far its top leans over, in pixels. */
  lean: number;
  alpha: number;
  /** How many hearts it should have let go by now. */
  hearts: number;
}

/** How one looks `t` seconds in, or null once it has gone. `still` is for people who have asked for less motion. */
export function cheerAt(kind: FoeId, way: Cheer['way'], t: number, still: boolean): CheerLook | null {
  const big = kind === 'bigGrump';
  const wiggleAt = POP + HOP * HOPS;
  const leaveAt = wiggleAt + (big ? WIGGLE : 0);
  const end = leaveAt + LEAVE;
  if (t >= end) return null;
  const look: CheerLook = {
    pose: 0, flash: t < FLASH, dx: 0, dy: 0, up: 0, lean: 0,
    alpha: Math.min(1, (end - t) / FADE),
    hearts: t < POP ? 0 : 1 + Math.floor((t - POP) / HEART_EVERY),
  };
  if (still) return look;
  if (t < POP) look.pose = t < POP * 0.6 ? 2 : 1;
  else if (t < wiggleAt) {
    const k = ((t - POP) % HOP) / HOP;
    // Up, down, and a squash on landing.
    if (k > 0.8) look.pose = 2;
    else [look.up, look.pose] = [Math.round(Math.sin((k / 0.8) * Math.PI) * (big ? 10 : 8)), 1];
  } else if (t < leaveAt) {
    const s = t - wiggleAt;
    look.lean = Math.sin(s * 14.5) * 10;
    look.dx = Math.sin(s * 14.5) * -2;
    look.pose = Math.floor(s * 5) % 2 ? 2 : 0;
  } else {
    const s = t - leaveAt;
    look.lean = Math.sin(s * 16) * (big ? 4 : 3);
    look.pose = Math.floor(s * 5) % 2 ? 1 : 0;
    if (way) [look.dx, look.dy] = [way.x * SPEED * s, way.y * SPEED * s];
  }
  return look;
}

/** Off sideways, away from whoever bopped it, or else wherever there is room. */
export function wayOut(x: number, y: number, fromX: number, clear: (x: number, y: number) => boolean): Cheer['way'] {
  const away = x < fromX ? -1 : 1;
  const ways = [{ x: away, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: -away, y: 0 }];
  return ways.find((way) => [0.25, 0.5, 0.75, 1].every((k) => clear(x + way.x * CHEER_WALK * k, y + way.y * CHEER_WALK * k))) ?? null;
}

/** Room beside the sprite for it to lean into. */
const LEAN = 10;

/** One as it looks now, leaning over from the ground up. */
export function cheerSprite(kind: FoeId, look: CheerLook): Sprite {
  const s = look.flash ? foeSprite(kind, look.pose, true) : happyFoeSprite(kind, look.pose);
  if (look.lean === 0) return s;
  const image = newCanvas(s.w + LEAN * 2, s.h);
  const c = image.getContext('2d')!;
  for (let row = 0; row < s.h; row += 2) {
    const shift = Math.round(look.lean * Math.max(0, 1 - row / s.ay));
    c.drawImage(s.image, 0, row, s.w, 2, LEAN + shift, row, s.w, 2);
  }
  return { ...s, image, w: image.width, ax: s.ax + LEAN };
}
