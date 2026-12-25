import type { BirdId } from '../logic/birds';
import type { Paint } from '../scenes/pixels';
import type { Dir } from '../world/state';
import { cached, dark, ellipse, flipped, light, makeSprite, silhouette, type Sprite } from './sprite';

/** Birds are drawn facing right, towards us and away. They are big and round, because they are for riding. */
export const BIRD_W = 50;
export const BIRD_H = 40;
/** Where a rider sits, up from the ground. */
export const SEAT: Readonly<Record<BirdId, number>> = { duck: 13, robin: 15, chick: 14, goose: 15, owl: 15, flamingo: 20, heron: 20, peacock: 16, swan: 14 };

/** 0 stands, 1 and 2 stride, 3 pecks at the ground. */
export type BirdPose = 0 | 1 | 2 | 3;

interface Build {
  body: string;
  belly: string;
  wing: string;
  beak: string;
  legs: string;
  /** Leg length. */
  tall: number;
  /** Neck length above the body; 0 for a head that sits right on it. */
  neck: number;
  head: number;
  size: [number, number];
}

const BUILDS: Readonly<Record<BirdId, Build>> = {
  duck: { body: '#ffd873', belly: '#fff0b8', wing: '#f2b84b', beak: '#f08a3c', legs: '#f08a3c', tall: 3, neck: 1, head: 6, size: [11, 7] },
  robin: { body: '#a9795c', belly: '#e8674f', wing: '#8a5d45', beak: '#f2b84b', legs: '#7a5a48', tall: 4, neck: 0, head: 6.5, size: [10, 8] },
  chick: { body: '#f7f9ff', belly: '#ffffff', wing: '#d3def2', beak: '#ffb648', legs: '#ffb648', tall: 3, neck: 0, head: 7, size: [10, 8] },
  goose: { body: '#f4efe6', belly: '#ffffff', wing: '#cfc4b8', beak: '#f08a3c', legs: '#f08a3c', tall: 4, neck: 6, head: 5, size: [11, 7.5] },
  owl: { body: '#8a5d42', belly: '#f3dcc0', wing: '#6e4833', beak: '#f2b84b', legs: '#d9a05a', tall: 3, neck: 0, head: 8, size: [10, 8.5] },
  flamingo: { body: '#ff9db3', belly: '#ffd3dc', wing: '#fff1f3', beak: '#4a3350', legs: '#f0718f', tall: 10, neck: 8, head: 4.5, size: [10, 6.5] },
  heron: { body: '#a9cbe8', belly: '#eef6ff', wing: '#6f9cc9', beak: '#ffd166', legs: '#5b6f96', tall: 10, neck: 8, head: 4.5, size: [11, 6] },
  peacock: { body: '#4657b8', belly: '#6f7fe0', wing: '#33408f', beak: '#ffd166', legs: '#ffd166', tall: 5, neck: 6, head: 5, size: [10, 7] },
  swan: { body: '#e6f6ff', belly: '#ffffff', wing: '#b4f0dc', beak: '#ffa94d', legs: '#6f7fb0', tall: 2, neck: 9, head: 4.5, size: [12, 7.5] },
};

function drawTail(p: Paint, id: BirdId, x: number, y: number, build: Build): void {
  const { body, wing } = build;
  if (id === 'peacock') {
    // A train of feathers with a star in each eye.
    for (const [dx, dy, r] of [[-10, 5, 4], [-12, -1, 4], [-11, -8, 4], [-6, -13, 4], [-4, 1, 5], [-4, -6, 5]] as const) {
      ellipse(p, x + dx + 2, y + dy, r + 1, r + 1, '#2f8f8a');
      ellipse(p, x + dx + 2, y + dy, r - 1, r - 1, '#57c9a8');
      p(x + dx + 1, y + dy, 3, 1, '#fff3b8');
      p(x + dx + 2, y + dy - 1, 1, 3, '#fff3b8');
    }
    return;
  }
  if (id === 'swan') {
    for (const [i, color] of ['#7be0c3', '#8fb8ff', '#d7a4ff'].entries()) p(x - 5 + i, y - 6 + i * 3, 7, 3, color);
    return;
  }
  p(x - 3, y - 4, 6, 3, wing);
  p(x - 4, y - 5, 4, 2, body);
  if (id === 'robin' || id === 'heron') p(x - 6, y - 3, 6, 2, dark(wing));
  if (id === 'goose') p(x - 5, y - 6, 4, 2, '#fff');
}

function drawHead(p: Paint, id: BirdId, x: number, y: number, build: Build): void {
  const { body, beak, head: r } = build;
  ellipse(p, x, y, r, r, body);
  ellipse(p, x - 1, y - r / 2, r / 2, r / 3, light(body, 0.45));
  const bx = Math.round(x + r - 1);
  if (id === 'owl') {
    ellipse(p, x + 1, y + 1, 6, 5, build.belly);
    p(x - 7, y - 10, 3, 4, build.wing);
    p(x + 5, y - 10, 3, 4, build.wing);
    for (const ex of [x - 3, x + 3]) {
      p(ex - 1, y - 2, 4, 4, '#ffd166');
      p(ex, y - 1, 2, 3, '#33203f');
      p(ex, y - 1, 1, 1, '#fff');
    }
    p(x + 1, y + 2, 2, 2, beak);
    return;
  }
  if (id === 'robin') ellipse(p, x + 2, y + 3, 4, 3, build.belly);
  if (id === 'goose') {
    p(x - 4, y + r + 1, 9, 2, '#d9443f');
    p(x + 2, y + r + 2, 3, 3, '#ffd166');
    p(x + 3, y + r + 4, 1, 1, '#8a5a1f');
  }
  if (id === 'flamingo') {
    p(bx, y - 1, 3, 2, '#ffe3ea');
    p(bx + 2, y, 2, 4, beak);
  } else if (id === 'heron') {
    p(bx, y - 1, 8, 2, beak);
    p(bx, y + 1, 5, 1, dark(beak));
    p(x - 7, y - 5, 7, 2, '#48659b');
    p(x - 9, y - 4, 4, 1, '#48659b');
  } else if (id === 'duck') {
    p(bx, y, 5, 2, beak);
    p(bx, y + 2, 4, 1, dark(beak));
    p(x - 2, y - r - 2, 2, 3, build.wing);
  } else {
    p(bx, y, id === 'goose' || id === 'swan' ? 5 : 3, 2, beak);
    p(bx, y + 2, 2, 1, dark(beak));
  }
  if (id === 'swan') p(bx - 1, y - 1, 2, 2, '#33203f');
  if (id === 'chick') {
    p(x - 1, y - r - 2, 1, 3, build.wing);
    p(x + 1, y - r - 1, 1, 2, build.wing);
  }
  if (id === 'peacock') for (const dx of [-2, 0, 2]) {
    p(x + dx, y - r - 3, 1, 3, build.wing);
    p(x + dx, y - r - 4, 1, 1, '#fff3b8');
  }
  // Eye and a rosy cheek.
  p(x + 1, y - 2, 2, 3, '#33203f');
  p(x + 1, y - 2, 1, 1, '#fff');
  if (id !== 'heron' && id !== 'robin') p(x, y + 2, 2, 1, '#f5a09a');
}

function drawBird(p: Paint, id: BirdId, pose: BirdPose): void {
  const b = BUILDS[id];
  const ground = 36;
  const [rx, ry] = b.size;
  const bob = pose === 1 || pose === 2 ? -1 : 0;
  const cx = 18;
  const cy = Math.round(ground - b.tall - ry + 1) + bob;

  // Legs.
  const leg = (x: number, lift: number) => {
    const top = Math.round(cy + ry) - 2;
    p(x, top, 2, ground - lift - top, b.legs);
    p(x, ground - 1 - lift, 4, 1, b.legs);
  };
  leg(pose === 1 ? 19 : pose === 2 ? 13 : 15, pose === 2 ? 2 : 0);
  leg(pose === 1 ? 13 : pose === 2 ? 20 : 20, pose === 1 ? 2 : 0);

  drawTail(p, id, cx - rx + 1, cy, b);
  ellipse(p, cx, cy, rx, ry, b.body);
  ellipse(p, cx + 2, cy + ry * 0.45, rx * 0.72, ry * 0.5, b.belly);

  // Head, up on its neck or down for a snack.
  const pecking = pose === 3;
  const hx = pecking ? cx + rx + 3 : Math.round(cx + rx * 0.62);
  const hy = pecking ? Math.min(ground - 5, cy + 5) : Math.round(cy - ry - b.neck + (b.neck ? -1 : 2));
  if (b.neck) {
    const sx = cx + Math.round(rx * 0.62) - 2;
    const steps = Math.max(Math.abs(hx - sx), Math.abs(cy - hy));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bend = pecking ? 0 : Math.sin(t * Math.PI) * 2;
      p(sx + (hx - 2 - sx) * t + bend, cy - 2 + (hy - cy + 2) * t, 4, 3, b.body);
      if (id === 'flamingo' && i % 4 < 2) p(sx + (hx - 2 - sx) * t + bend, cy - 2 + (hy - cy + 2) * t, 4, 1, '#fff');
    }
  }
  drawHead(p, id, hx, hy, b);

  // Wing on top, flapping a little when running.
  const wy = cy - 1 + (pose === 1 ? -2 : 0);
  ellipse(p, cx - 2, wy, rx * 0.6, ry * 0.5, b.wing);
  ellipse(p, cx - 3, wy - 1, rx * 0.4, ry * 0.25, light(b.wing, 0.3));
  p(cx - 2 - Math.round(rx * 0.6), wy, 3, 2, dark(b.wing, 0.2));
  if (id === 'flamingo') for (const dx of [-5, -1, 3]) p(cx - 2 + dx, wy - 2, 2, 4, '#e5484d');
  if (id === 'robin') p(cx + 4, cy - 1, 5, 5, b.belly);
  if (id === 'peacock') for (const [dx, dy] of [[-5, -1], [-1, 1], [2, -1]] as const) p(cx + dx, wy + dy, 1, 1, '#fff3b8');
  if (id === 'swan') {
    p(cx - 7, wy + 1, 9, 1, '#8fb8ff');
    p(cx - 6, wy + 2, 7, 1, '#d7a4ff');
  }
  if (id === 'owl') for (const [dx, dy] of [[-2, 3], [2, 3], [0, 5], [4, 5]] as const) p(cx + dx, cy + dy, 1, 1, b.wing);
}

/** The middle of a bird seen from the front or the back. */
const MID = 20;
const GROUND = 36;

/** The parts of a bird seen from the front or the back, so that a rider can go between them. */
interface Pieces {
  tail(): void;
  body(): void;
  head(): void;
}

function pieces(p: Paint, id: BirdId, pose: BirdPose, away: boolean, ridden: boolean): Pieces {
  const b = BUILDS[id];
  const rx = b.size[0] * 0.86;
  const ry = b.size[1] * 1.04;
  const striding = pose === 1 || pose === 2;
  // A waddle: up on one leg, leaning over it.
  const sway = pose === 1 ? -1 : pose === 2 ? 1 : 0;
  const cx = MID + sway;
  const cy = Math.round(GROUND - b.tall - ry + 1) - (striding ? 1 : 0);
  const pecking = pose === 3;
  const flap = pose === 1 ? -2 : 0;

  const feather = (x: number, y: number, r: number) => {
    ellipse(p, x, y, r + 1, r + 1, '#2f8f8a');
    ellipse(p, x, y, r - 1, r - 1, '#57c9a8');
    p(x - 1, y, 3, 1, '#fff3b8');
    p(x, y - 1, 1, 3, '#fff3b8');
  };

  const tail = () => {
    if (id === 'peacock') {
      // Fanned out behind when it comes towards us, trailing when it goes.
      if (away) for (const [dx, dy, r] of [[-8, 1, 3], [8, 1, 3], [-4, 5, 4], [4, 5, 4], [0, 2, 4]] as const) feather(cx + dx, cy + dy, r);
      else for (const a of [-1.45, 1.45, -0.98, 0.98, -0.5, 0.5, 0]) feather(Math.round(MID + Math.sin(a) * 15), Math.round(cy - 1 - Math.cos(a) * 14), 4);
      return;
    }
    if (id === 'swan') {
      for (const [i, color] of ['#7be0c3', '#8fb8ff', '#d7a4ff'].entries()) {
        if (away) p(cx - 5 + i, cy - 1 + i * 3, 11 - i * 2, 3, color);
        else for (const side of [-1, 1]) p(cx + side * (8 + i) - 1, cy - 8 + i * 3, 3, 4, color);
      }
      return;
    }
    if (!away) return;
    p(cx - 3, cy, 7, 4, b.wing);
    p(cx - 2, cy + 4, 5, 2, dark(b.wing, 0.2));
    p(cx - 2, cy, 5, 1, light(b.wing, 0.3));
    if (id === 'goose') p(cx - 2, cy + 4, 5, 2, '#fff');
    if (id === 'robin' || id === 'heron') p(cx - 1, cy + 6, 3, 2, dark(b.wing));
  };

  const body = () => {
    const leg = (x: number, lift: number) => {
      const top = Math.round(cy + ry) - 2;
      p(x, top, 2, GROUND - lift - top, b.legs);
      p(x - 1, GROUND - 1 - lift, 4, 1, b.legs);
    };
    leg(MID - 6, pose === 2 ? 2 : 0);
    leg(MID + 4, pose === 1 ? 2 : 0);
    ellipse(p, cx, cy, rx, ry, b.body);
    if (!away) {
      ellipse(p, cx, cy + ry * 0.22, rx * 0.7, ry * 0.7, b.belly);
      if (id === 'owl') for (const [dx, dy] of [[-3, 1], [1, 1], [4, 2], [-1, 3], [-4, 4], [3, 4]] as const) p(cx + dx, cy + dy, 1, 1, b.wing);
    }
    for (const side of [-1, 1]) {
      // Folded along its sides from the front, and over its back from behind.
      const wx = cx + side * (away ? rx * 0.5 : rx - 1);
      const wy = cy - 1 + flap;
      const w = away ? rx * 0.5 : 3;
      ellipse(p, wx, wy, w, ry * 0.68, b.wing);
      ellipse(p, wx - 1, wy - ry * 0.25, w * 0.5, ry * 0.25, light(b.wing, 0.3));
      p(wx - 1, wy + ry * 0.68 - 1, 2, 2, dark(b.wing, 0.2));
      if (id === 'flamingo') for (const dy of [-3, 1]) p(wx - (away ? 3 : 2), wy + dy, away ? 6 : 4, 2, '#e5484d');
      if (id === 'peacock') for (const dy of [-3, 2]) p(wx, wy + dy, 1, 1, '#fff3b8');
      if (id === 'swan') {
        p(wx - 2, wy + 1, 4, 1, '#8fb8ff');
        p(wx - 1, wy + 3, 3, 1, '#d7a4ff');
      }
    }
  };

  const head = () => {
    const r = b.head;
    const hx = cx;
    let hy = Math.round(b.neck ? cy - ry - b.neck + 1 : cy - ry + 2);
    // With someone on its back it stretches forward, which from the front brings its head down.
    if (ridden && !away) hy = Math.round(cy - ry * (b.neck > 1 ? 0.4 : 0.1) - b.neck * 0.2);
    if (pecking) hy = away ? cy - 3 : cy + 4;
    if (b.neck && !pecking) for (let y = hy; y <= cy; y++) p(hx - 2, y, 5, 1, id === 'flamingo' && (y - hy) % 4 < 2 ? '#fff' : b.body);
    ellipse(p, hx, hy, r, r, b.body);
    ellipse(p, hx - 1, hy - r / 2, r / 2, r / 3, light(b.body, 0.45));

    // What is on top of its head shows from both sides.
    if (id === 'owl') for (const x of [-7, 5]) p(hx + x, hy - 10, 3, 4, b.wing);
    if (id === 'duck') p(hx - 1, hy - r - 2, 2, 3, b.wing);
    if (id === 'chick') {
      p(hx - 1, hy - r - 2, 1, 3, b.wing);
      p(hx + 1, hy - r - 1, 1, 2, b.wing);
    }
    if (id === 'peacock') for (const dx of [-2, 0, 2]) {
      p(hx + dx, hy - r - 3, 1, 3, b.wing);
      p(hx + dx, hy - r - 4, 1, 1, '#fff3b8');
    }
    if (id === 'heron') {
      p(hx - 2, hy - 5, 5, 2, '#48659b');
      if (away) p(hx - 1, hy - 3, 3, 6, '#48659b');
    }
    if (id === 'goose') {
      p(hx - 4, hy + r + 1, 9, 2, '#d9443f');
      if (!away) {
        p(hx - 1, hy + r + 2, 3, 3, '#ffd166');
        p(hx, hy + r + 4, 1, 1, '#8a5a1f');
      }
    }
    if (away) return;

    if (id === 'owl') {
      ellipse(p, hx, hy + 1, 7, 5, b.belly);
      for (const x of [-5, 2]) {
        p(hx + x, hy - 2, 4, 4, '#ffd166');
        p(hx + x + 1, hy - 1, 2, 3, '#33203f');
        p(hx + x + 1, hy - 1, 1, 1, '#fff');
      }
      p(hx - 1, hy + 2, 2, 2, b.beak);
      return;
    }
    if (id === 'robin') ellipse(p, hx, hy + 3, 5, 3, b.belly);
    const apart = r < 6 ? 2 : 3;
    for (const x of [-apart - 1, apart]) {
      p(hx + x, hy - 2, 2, 3, '#33203f');
      p(hx + x, hy - 2, 1, 1, '#fff');
      if (id !== 'heron' && id !== 'robin') p(hx + x, hy + 2, 2, 1, '#f5a09a');
    }
    if (id === 'flamingo') {
      p(hx - 1, hy, 3, 3, '#ffe3ea');
      p(hx - 1, hy + 3, 3, 2, b.beak);
    } else if (id === 'heron') {
      p(hx - 1, hy, 3, 3, b.beak);
      p(hx, hy + 3, 1, 4, dark(b.beak));
    } else {
      const wide = id === 'duck' ? 5 : 3;
      p(hx - (wide - 1) / 2, hy, wide, 2, b.beak);
      p(hx - 1, hy + 2, 3, 1, dark(b.beak));
    }
  };
  return { tail, body, head };
}

/** From the front the tail is furthest away, and from behind the head is. */
function drawEndOn(p: Paint, id: BirdId, pose: BirdPose, away: boolean): void {
  const { tail, body, head } = pieces(p, id, pose, away, false);
  for (const part of away ? [head, body, tail] : [tail, body, head]) part();
}

const endOn = (draw: (p: Paint) => void) => makeSprite(BIRD_W, 58, (p) => draw((x, y, w, h, c) => p(x + 5, y + 20, w, h, c)), { ax: 25, ay: 57 });

export const birdSprite = cached((id: BirdId, pose: BirdPose, dir: Dir): Sprite => {
  if (dir === 'left') return flipped(birdSprite(id, pose, 'right'));
  if (dir !== 'right') return endOn((p) => drawEndOn(p, id, pose, dir === 'up'));
  return makeSprite(BIRD_W, BIRD_H, (p) => drawBird((x, y, w, h, c) => p(x + 5, y + 2, w, h, c), id, pose), { ax: 23, ay: 39 });
});

/** A bird that has settled down, with its legs tucked under it. */
export const nestledSprite = cached((id: BirdId): Sprite => {
  const s = birdSprite(id, 0, 'down');
  const image = document.createElement('canvas');
  image.width = s.w;
  image.height = s.h - BUILDS[id].tall + 1;
  image.getContext('2d')!.drawImage(s.image, 0, 0);
  return { ...s, image, h: image.height, ay: image.height - 1 };
});

/** A closed eye, and the rosy cheek under it. */
function drawShutEye(p: Paint, x: number, y: number, blush = true): void {
  p(x - 1, y - 1, 1, 1, '#33203f');
  p(x, y, 2, 1, '#33203f');
  p(x + 2, y - 1, 1, 1, '#33203f');
  if (blush) p(x, y + 2, 2, 1, '#f5a09a');
}

/** Fast asleep, side on: a round heap of feathers with its head tucked in. Long necks fold back along the body. */
function drawAsleep(p: Paint, id: BirdId, breath: 0 | 1): void {
  const b = BUILDS[id];
  const rx = b.size[0];
  const ry = b.size[1] + 0.5 + breath / 2;
  const cx = 18;
  const cy = Math.round(GROUND - ry);
  const top = Math.round(cy - ry);

  if (id === 'peacock') {
    // Its train is laid out along the ground.
    for (const [dx, dy, r] of [[-15, 5, 3], [-11, 0, 4], [-9, 4, 4]] as const) {
      ellipse(p, cx + dx, cy + dy - 1, r + 1, r, '#2f8f8a');
      ellipse(p, cx + dx, cy + dy - 1, r - 1, r - 1, '#57c9a8');
      p(cx + dx - 1, cy + dy - 1, 3, 1, '#fff3b8');
      p(cx + dx, cy + dy - 2, 1, 3, '#fff3b8');
    }
  } else drawTail(p, id, cx - rx + 2, cy + 2, b);
  ellipse(p, cx, cy, rx, ry, b.body);
  ellipse(p, cx + 2, cy + ry * 0.45, rx * 0.72, ry * 0.5, b.belly);

  const wing = () => {
    ellipse(p, cx - 3, cy + 1, rx * 0.62, ry * 0.52, b.wing);
    ellipse(p, cx - 4, cy, rx * 0.4, ry * 0.25, light(b.wing, 0.3));
    p(cx - 3 - Math.round(rx * 0.62), cy + 2, 3, 2, dark(b.wing, 0.2));
    if (id === 'flamingo') for (const dx of [-5, -1, 3]) p(cx - 3 + dx, cy - 1, 2, 4, '#e5484d');
    if (id === 'peacock') for (const [dx, dy] of [[-5, 0], [-1, 2], [2, 0]] as const) p(cx - 1 + dx, cy + dy, 1, 1, '#fff3b8');
    if (id === 'swan') {
      p(cx - 8, cy + 2, 9, 1, '#8fb8ff');
      p(cx - 7, cy + 3, 7, 1, '#d7a4ff');
    }
  };

  const r = b.head;
  if (b.neck > 1) {
    // The neck comes up from the chest and bends back, and the beak goes under the wing.
    const hx = cx - 1;
    const hy = top + 1;
    const edge = dark(b.body, 0.4);
    const neck: [number, number][] = [];
    for (let i = 0; i <= 20; i++) {
      const a = -0.6 + (i / 20) * 2.9;
      neck.push([Math.round(cx + 4 + Math.cos(a) * 5), Math.round(top + 4 - Math.sin(a) * 6)]);
    }
    for (const [x, y] of neck) ellipse(p, x, y, 3, 3, edge);
    for (const [x, y] of neck) ellipse(p, x, y, 2, 2, b.body);
    p(cx + 6, top + 7, 5, 4, b.body);
    if (id === 'flamingo') for (const [dx, dy, w, h] of [[7, 5, 5, 2], [7, 0, 5, 2], [3, -4, 2, 5]] as const) p(cx + dx, top + dy, w, h, '#fff');
    if (id === 'goose') {
      p(cx + 7, top + 4, 5, 2, '#d9443f');
      p(cx + 8, top + 6, 3, 3, '#ffd166');
      p(cx + 9, top + 8, 1, 1, '#8a5a1f');
    }
    ellipse(p, hx, hy, r + 1, r + 1, edge);
    ellipse(p, hx, hy, r, r, b.body);
    ellipse(p, hx + 1, hy - r / 2, r / 2, r / 3, light(b.body, 0.45));
    if (id === 'heron') {
      p(hx - 1, hy - 5, 8, 2, '#48659b');
      p(hx + 5, hy - 4, 4, 1, '#48659b');
    }
    if (id === 'peacock') for (const dx of [-2, 0, 2]) {
      p(hx + dx, hy - r - 3, 1, 3, b.wing);
      p(hx + dx, hy - r - 4, 1, 1, '#fff3b8');
    }
    if (id === 'flamingo') {
      p(hx - r - 1, hy + 1, 3, 3, '#ffe3ea');
      p(hx - r - 2, hy + 3, 3, 3, b.beak);
    } else if (id === 'heron') for (let i = 0; i < 7; i++) p(hx - r + 1 - i, hy + 1 + (i >> 1), 2, 2, b.beak);
    else p(hx - r - 1, hy + 1, 3, 3, b.beak);
    wing();
    drawShutEye(p, hx - 2, hy, id !== 'heron');
    return;
  }

  wing();
  const hx = Math.round(cx + rx * 0.5);
  const hy = Math.round(top + r * 0.55);
  ellipse(p, hx, hy, r, r, b.body);
  ellipse(p, hx - 1, hy - r / 2, r / 2, r / 3, light(b.body, 0.45));
  if (id === 'owl') {
    ellipse(p, hx + 1, hy + 1, 6, 5, b.belly);
    for (const dx of [-7, 5]) p(hx + dx, hy - 9, 3, 4, b.wing);
    drawShutEye(p, hx - 3, hy + 1);
    drawShutEye(p, hx + 3, hy + 1);
    p(hx + 1, hy + 3, 2, 2, b.beak);
    return;
  }
  if (id === 'robin') ellipse(p, hx + 2, hy + 3, 4, 3, b.belly);
  if (id === 'duck') p(hx - 2, hy - r - 2, 2, 3, b.wing);
  if (id === 'chick') {
    p(hx - 1, hy - r - 2, 1, 3, b.wing);
    p(hx + 1, hy - r - 1, 1, 2, b.wing);
  }
  p(hx + r - 3, hy + 2, id === 'duck' ? 4 : 3, 2, b.beak);
  p(hx + r - 3, hy + 4, 2, 1, dark(b.beak));
  drawShutEye(p, hx, hy, id !== 'robin');
}

const asleepFacing = cached((id: BirdId, breath: 0 | 1): Sprite =>
  makeSprite(BIRD_W, BIRD_H, (p) => {
    // Nothing goes below the ground, so it lies flat on it.
    drawAsleep((x, y, w, h, c) => y < GROUND && p(x + 5, y + 2, w, Math.min(h, GROUND - y), c), id, breath);
  }, { ax: 23, ay: 38 }));

/**
 * A sleeping bird. `side` is where to find its face, so that a neighbour on the other side hides
 * no more than its back. Only a peacock looks away from its own train. `breath` is 1 when it has breathed in.
 */
export const asleepSprite = cached((id: BirdId, breath: 0 | 1, side: 'left' | 'right'): Sprite => {
  const s = asleepFacing(id, breath);
  const turned = BUILDS[id].neck > 1 && id !== 'peacock';
  return (side === 'left') !== turned ? flipped(s) : s;
});

/** A bird with someone on it: what goes behind the rider, and what goes in front. */
export const mountSprites = cached((id: BirdId, pose: BirdPose, dir: Dir): { behind: Sprite; front: Sprite | null } => {
  if (dir === 'left' || dir === 'right') return { behind: birdSprite(id, pose, dir), front: null };
  const away = dir === 'up';
  return {
    behind: endOn((p) => {
      const { tail, body, head } = pieces(p, id, pose, away, true);
      if (away) head();
      else tail();
      body();
    }),
    front: endOn((p) => {
      const { tail, head } = pieces(p, id, pose, away, true);
      if (away) tail();
      else head();
    }),
  };
});

const GAIT: readonly BirdPose[] = [1, 0, 2, 0];

/** The step of a running bird after `t` seconds. Faster birds have quicker feet. */
export function stridePose(t: number, speed = 1.5): BirdPose {
  return GAIT[Math.floor(t * (6 + speed * 4)) % 4]!;
}

export const birdShadow = cached((id: BirdId): Sprite => silhouette(birdSprite(id, 0, 'right'), '#9c8466'));
