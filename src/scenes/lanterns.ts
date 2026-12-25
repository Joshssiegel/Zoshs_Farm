import { cached, makeSprite, mix, pixelMap, type Sprite } from '../art/sprite';
import { addWish, ageOf, festivalLanterns, LANTERN_SECONDS, lanternAt, type Lantern } from '../logic/lanterns';
import type { PlayerId, World, WorldEvent } from '../world/state';

type Wish = Lantern & { by: PlayerId };

/** A light for the night to spare, as `worldView` keeps them. */
interface Light {
  x: number;
  y: number;
  r: number;
}

const PAPERS = ['#ffb765', '#ff9c66', '#ffcd7a', '#f88f98'] as const;

/** The same lantern, further and further away. */
const SHAPES = [
  ['...ppppp...', '.ppplllppp.', 'pplllllllpp', 'ppllllllopp', 'ppplllllopp', 'pplllwllopp', 'pplllwllopp', '.pllwwwlop.', '.pllwwwlop.', '.pplwwwopp.', '..plwwwop..', '..rrrrrrr..', '....f.f....'],
  ['..pppp..', '.plllpp.', 'pplllopp', 'pplwlopp', 'pllwwlop', '.plwwop.', '.plwwop.', '.rrrrrr.'],
  ['.ppp.', 'pllop', 'plwop', 'plwop', '.rrr.'],
  ['.l.', 'lwl', '.l.'],
] as const;
/** How far through its flight each shape takes over, and the light it gives. */
const FROM = [0, 0.42, 0.7, 0.88] as const;
const LIGHT = [14, 12, 9, 6] as const;

const lanternSprite = cached((shape: number, paper: number, flicker: boolean): Sprite => {
  const rows = SHAPES[shape]!;
  const w = rows[0]!.length;
  const color = PAPERS[paper]!;
  return makeSprite(w + 2, rows.length + 2, (p) => {
    pixelMap(p, rows, { p: color, l: mix(color, '#fff6d0', flicker ? 0.5 : 0.68), w: flicker ? '#fff3b8' : '#ffffff', r: mix(color, '#8a3f3a', 0.55), f: '#ffd166', o: mix(color, '#fff3b8', 0.25) }, 1, 1);
  }, { ax: (w + 1) / 2, ay: Math.floor(rows.length / 2) + 1, outline: [0.6, 0.55, 0.45, 0][shape]! });
});

/** Overhead, at arm's length. */
const HANDS = 38;

/** How much of a lantern to show so close to someone's face, which is `FACE` above their feet. */
const FACE = 20;
function clearOf(people: Iterable<{ x: number; y: number }>, x: number, y: number): number {
  let shown = 1;
  for (const one of people) shown = Math.min(shown, Math.max(0.2, (Math.hypot(one.x - x, one.y - FACE - y) - 8) / 10));
  return shown;
}

/** The lanterns in the air. Only for show, but the same show on every phone. */
export function createLanterns() {
  let wishes: Wish[] = [];
  return {
    release(e: Extract<WorldEvent, { type: 'wish' }>): void {
      // Seldom two alike in a row.
      wishes = addWish(wishes, { x: e.x, y: e.y - HANDS, at: e.at, by: e.player, paper: Math.floor(e.at / 5) + e.x });
    },
    /** Draws those in view, whose top left corner is at `cx`, `cy`, and adds their light to `glows`. They fade in front of `people`, who stay in plain sight. */
    draw(ctx: CanvasRenderingContext2D, world: World, cx: number, cy: number, w: number, h: number, now: number, still: boolean, glows: Light[], people: readonly { x: number; y: number }[]): void {
      const { clock, lanterns: festival } = world;
      // The margin is for phones whose clock is a little behind the host's.
      wishes = wishes.filter((l) => ageOf(l, clock) < LANTERN_SECONDS && ageOf(l, clock) > -10);
      const all = festival && clock < festival.until + LANTERN_SECONDS * 2 ? [...festivalLanterns(festival, clock), ...wishes] : wishes;
      const flying = all.map((lantern) => ({ lantern, ...lanternAt(lantern, clock, still), part: Math.max(0, ageOf(lantern, clock)) / LANTERN_SECONDS }));
      // The higher ones are further off, so they go behind.
      flying.sort((a, b) => b.part - a.part);
      for (const { lantern, x, y, part } of flying) {
        if (x < cx - 30 || x > cx + w + 30 || y < cy - 30 || y > cy + h + 30) continue;
        const shape = still ? 0 : FROM.findLastIndex((from) => part >= from);
        const paper = ((lantern.paper % PAPERS.length) + PAPERS.length) % PAPERS.length;
        const flicker = !still && Math.sin(now * 5 + lantern.paper * 2.3) > 0.55;
        const s = lanternSprite(shape, paper, flicker);
        const shown = Math.min(1, part * 40, (1 - part) * 9) * clearOf(people, x, y);
        ctx.globalAlpha = shown;
        ctx.drawImage(s.image, Math.round(x) - s.ax - Math.round(cx), Math.round(y) - s.ay - Math.round(cy));
        ctx.globalAlpha = 1;
        const r = Math.round(LIGHT[shape]! * Math.sqrt(shown));
        if (r > 1) glows.push({ x, y, r });
      }
    },
  };
}
