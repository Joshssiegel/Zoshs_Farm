import type { Paint } from './pixels';

/**
 * The two anglers, seen from behind, sitting on the dock. Each is a head and a body drawn from the
 * text maps below, one character per grid pixel, so the art can be edited by eye.
 */

type Sprite = readonly string[];
type Palette = Readonly<Record<string, string>>;

/** Left: yellow bobble hat, long auburn hair, teal scarf, pink coat. */
const HER: Palette = {
  P: '#fff6dc', p: '#e3cf9e',
  H: '#ffd166', h: '#d99a2b', y: '#ffe59a',
  R: '#8a4627', r: '#5c2b18', l: '#b8683a',
  S: '#63c2b2', s: '#35857c',
  C: '#e8647c', c: '#b23f5c', L: '#f78fa0',
  W: '#fff1d6', w: '#d8c29a',
  M: '#63c2b2', m: '#35857c',
};

const HER_HEAD: Sprite = [
  '.......PPP.......',
  '......PPPPp......',
  '......PPPpp......',
  '.......ppp.......',
  '.....hHHHHHh.....',
  '....hyHHhHHHh....',
  '...hyHHHhHHHHh...',
  '...hHhHHhHHhHh...',
  '..yhyhyhyhyhyhh..',
  '..HhHhHhHhHhHhh..',
  '..rRlRRRRRRRlRr..',
  '..RRlRRRrRRRlRR..',
  '.rRlRRRRrRRRRlRr.',
  '.RRlRRrRRRRrRlRR.',
  '.rRRlRrRRlRrRlRr.',
  '..rRlRrRRlRrRlr..',
  '..rRRlRRlRRlRRr..',
  '...rRrRRlRRrRr...',
  '....r.rRr.rr.....',
];

const HER_BODY: Sprite = [
  '....sSSSSSSSs....',
  '...sSSsSSSsSSs...',
  '...cCCsSSSsCCc...',
  '..cLCCCCCCCCCCc..',
  '.cLLCCCCCCCCCCCc.',
  '.cLCcCCCCCCCcCCc.',
  '.cLCcCCCCCCCcCCc.',
  'cCLCcCCCCCCCcCCCc',
  'cCCCcCCCCCCCcCCCc',
  'cCCCcCCCCCCCcCCCc',
  'cCCCccccccccccCCc',
  'WWWwcLCCcCCCcwWWW',
  'wwwcLCCCcCCCCcwww',
  'MMmcLCCCcCCCCcmMM',
  '.mcLCCCCcCCCCCcm.',
  '.cLCCCCCcCCCCCCc.',
  '.WWWWWWWWWWWWWWW.',
  '..wwwwwwwwwwwww..',
];

/** Right: blue ribbed beanie, short dark hair and ears, red scarf, green coat, hand on the rod. */
const HIM: Palette = {
  P: '#ffffff', p: '#c9dfe8',
  B: '#8ecae6', d: '#4f8fb5', y: '#c2e6f6',
  K: '#43291d', k: '#6b4430',
  e: '#eeb48c', E: '#c98a66',
  S: '#d9443f', s: '#9c2a2c', t: '#f4e3c1',
  C: '#46a36b', c: '#27704a', L: '#6cc48c',
  G: '#3d5a80', g: '#22324d', W: '#f4e3c1',
  Z: '#2c4a63',
};

const HIM_HEAD: Sprite = [
  '.......PPp........',
  '......PPPpp.......',
  '.......ppp........',
  '.....dByBBBd......',
  '....dyyBBBBBd.....',
  '...dyBdBBdBBBd....',
  '...dBBdBBdBBdd....',
  '..dddddddddddd....',
  '..yByByByByByB....',
  '..BdBdBdBdBdBd....',
  '..KKKkKKKKkKKK....',
  '..eKKKKkKKKKKe....',
  '..EKKkKKKKkKKE....',
  '....KKKKKKKK......',
  '......eeee........',
];

const HIM_BODY: Sprite = [
  '.....EeeeeE.......',
  '...sSSSSSSSSs.....',
  '..sSSSSSSSSSSs....',
  '.ccssssssssssc....',
  '.cLLCCCCCCCCcccc..',
  'cLcLCCCCCCCCcLLCc.',
  'cLccccccccccccLCCW',
  'cLcLCCCCCCCCccCCWW',
  'cCcCCCCCCCCCccccW.',
  'cCccccccccccccc...',
  'cCcLCCCCCCCCCc....',
  'cCcCCCCCCCCCCc....',
  'WWWccccccccccc....',
  'GGgcLCCCCCCCCCc...',
  'gGgcCCCCCCCCCCc...',
  '.ccccccccccccc....',
  '.ZZZZZZZZZZZZ.....',
];

/** The loose end of the red scarf, hanging at rest and lifted by a gust. */
const SCARF_TAIL: readonly Sprite[] = [
  [
    'SSs..',
    'sSSs.',
    '.sSs.',
    '.SSs.',
    '.ttt.',
    '.SSs.',
    '.sSSs',
    '..SSs',
    '..t.t',
  ],
  [
    'SSs.....',
    '.sSSs...',
    '..sSSs..',
    '...sttSs',
    '....sSSS',
    '.....sSt',
    '......t.',
  ],
];

/** Where each sprite's top-left pixel sits on the grid. */
const HER_AT = { x: 3, head: 96, body: 109 };
const HIM_AT = { x: 21, head: 96, body: 109 };
/** The gloved fingers that close over the rod, and the grip below them. */
const ROD_HAND: Sprite = ['.GGg', 'GGGg', 'gGg.', '.g..'];
/** The bottom-left pixel of the rod: the hand goes here, and the rod pivots on it. */
export const ROD_BASE = { x: 36, y: 116 };

const NIGHT = '#1d2150';
const LANTERN = '#ffb648';

function mix(from: string, to: string, amount: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const part = (i: number) => Math.round(channel(from, i) + (channel(to, i) - channel(from, i)) * amount);
  return `#${[0, 1, 2].map((i) => part(i).toString(16).padStart(2, '0')).join('')}`;
}

/** `rim` is how strongly the lantern, off to the right, catches the right-hand edge at night. */
function drawSprite(b: Paint, sprite: Sprite, palette: Palette, x: number, y: number, night: boolean, rim = 0): void {
  sprite.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = palette[row[dx]!];
      if (!color) continue;
      if (!night) {
        b(x + dx, y + dy, 1, 1, color);
        continue;
      }
      const edge = (row[dx + 1] ?? '.') === '.';
      const inner = (row[dx + 2] ?? '.') === '.';
      const glow = edge ? rim : inner ? rim / 2 : 0;
      b(x + dx, y + dy, 1, 1, mix(mix(color, NIGHT, 0.22), LANTERN, glow));
    }
  });
}

export interface AnglerPose {
  /** Pixels each head has risen with a breath, and leant sideways towards the other. */
  her: { rise: number; lean: number };
  him: { rise: number; lean: number };
  gust: boolean;
}

/** Whether `seconds` falls in a window that repeats every `period`. */
const during = (seconds: number, period: number, from: number, length: number) => {
  const at = seconds % period;
  return at >= from && at < from + length;
};

/**
 * The idle animation, on slow timings that do not line up. `calm` (during a mini-game) leaves only
 * the breathing, so nothing draws the eye. With reduced motion the two sit still.
 */
export function anglerPose(seconds: number, calm: boolean, still: boolean): AnglerPose {
  if (still) return { her: { rise: 0, lean: 0 }, him: { rise: 0, lean: 0 }, gust: false };
  const lean = (from: number, length: number) => (!calm && during(seconds, 13, from, length) ? 1 : 0);
  return {
    her: { rise: during(seconds, 3.8, 1.9, 1.9) ? 1 : 0, lean: lean(6, 3.6) },
    him: { rise: during(seconds, 4.4, 0.7, 2.1) ? 1 : 0, lean: -lean(6.9, 2.4) },
    // A short flap: up, down, up.
    gust: !calm && (during(seconds, 7.3, 3, 0.35) || during(seconds, 7.3, 3.55, 0.5)),
  };
}

/** A head, with the bobble (its top rows) leaning a pixel further, which reads as a tilt. */
function drawHead(b: Paint, sprite: Sprite, palette: Palette, x: number, y: number, lean: number, night: boolean, rim: number): void {
  drawSprite(b, sprite.slice(0, 4), palette, x + lean * 2, y, night, rim);
  drawSprite(b, sprite.slice(4), palette, x + lean, y + 4, night, rim);
}

/** Three soft rings around the flame, drawn row by row so they stay round. */
function drawLanternGlow(b: Paint): void {
  for (const radius of [13, 9, 5]) {
    for (let dy = -radius; dy <= radius; dy++) {
      const half = Math.round(Math.sqrt(radius * radius - dy * dy));
      b(44 - half, 118 + dy, half * 2 + 1, 1, 'rgba(255, 196, 90, 0.08)');
    }
  }
}

function drawLantern(b: Paint): void {
  b(43, 114, 3, 1, '#3a2418');
  b(42, 115, 1, 1, '#3a2418');
  b(46, 115, 1, 1, '#3a2418');
  b(42, 116, 5, 1, '#6b4226');
  b(42, 117, 5, 4, '#ffd36b');
  b(44, 118, 1, 2, '#fff6c9');
  b(42, 117, 1, 4, '#8a5a2a');
  b(46, 117, 1, 4, '#8a5a2a');
  b(42, 121, 5, 1, '#3a2418');
}

/** Both anglers, without the hand on the rod, which goes over the rod. */
export function drawAnglers(b: Paint, night: boolean, pose: AnglerPose): void {
  if (night) drawLanternGlow(b);
  // Their shadow on the planks.
  b(4, 125, 15, 1, '#7a4a26');
  b(22, 125, 14, 1, '#7a4a26');

  const { her, him } = pose;
  drawSprite(b, HER_BODY, HER, HER_AT.x, HER_AT.body, night, 0.1);
  drawHead(b, HER_HEAD, HER, HER_AT.x, HER_AT.head - her.rise, her.lean, night, 0.15);

  drawSprite(b, HIM_BODY, HIM, HIM_AT.x, HIM_AT.body, night, 0.55);
  drawHead(b, HIM_HEAD, HIM, HIM_AT.x, HIM_AT.head - him.rise, him.lean, night, 0.45);
  const tail = SCARF_TAIL[pose.gust ? 1 : 0]!;
  drawSprite(b, tail, HIM, HIM_AT.x + (pose.gust ? 0 : 1), HIM_AT.body + 1, night);

  if (night) drawLantern(b);
}

/** Drawn after the rod, so the glove wraps round it. */
export function drawRodHand(b: Paint, night: boolean): void {
  b(ROD_BASE.x - 2, ROD_BASE.y + 3, 2, 2, '#c9a06a');
  b(ROD_BASE.x - 1, ROD_BASE.y + 2, 2, 2, '#c9a06a');
  drawSprite(b, ROD_HAND, HIM, ROD_BASE.x - 1, ROD_BASE.y - 1, night, 0.4);
}
