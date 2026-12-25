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

const PAPERS = ['#ff9f38', '#fb7f45', '#ffb84a', '#ee6f78'] as const;

/** The same lantern, further and further away. */
const SHAPES = [
  ['...ppppp...', '.ppplllppp.', 'pplllllllpp', 'ppllllllopp', 'ppplllllopp', 'pplllwllopp', 'pplllwllopp', '.pllwwwlop.', '.pllwwwlop.', '.pplwwwopp.', '..plwwwop..', '..rrrrrrr..', '....f.f....'],
  ['..pppp..', '.plllpp.', 'pplllopp', 'pplwlopp', 'pllwwlop', '.plwwop.', '.plwwop.', '.rrrrrr.'],
  ['.ppp.', 'pllop', 'plwop', 'plwop', '.rrr.'],
  ['.l.', 'lwl', '.l.'],
] as const;
/** How far through its flight each shape takes over, and the light it gives. */
const FROM = [0, 0.42, 0.7, 0.88] as const;
const LIGHT = [17, 14, 11, 6] as const;

const lanternSprite = cached((shape: number, paper: number, flicker: boolean): Sprite => {
  const rows = SHAPES[shape]!;
  const w = rows[0]!.length;
  const color = PAPERS[paper]!;
  return makeSprite(w + 2, rows.length + 2, (p) => {
    pixelMap(p, rows, { p: color, l: mix(color, '#fff3b8', flicker ? 0.45 : 0.6), w: flicker ? '#fff3b8' : '#fffbe6', r: mix(color, '#8a3f3a', 0.55), f: '#ffd166', o: mix(color, '#fff3b8', 0.25) }, 1, 1);
  }, { ax: (w + 1) / 2, ay: Math.floor(rows.length / 2) + 1, outline: [0.6, 0.55, 0.45, 0][shape]! });
});

/** Overhead, at arm's length. */
const HANDS = 38;

/** The lanterns in the air. Only for show, but the same show on every phone. */
export function createLanterns() {
  let wishes: Wish[] = [];
  return {
    release(e: Extract<WorldEvent, { type: 'wish' }>): void {
      // Seldom two alike in a row.
      wishes = addWish(wishes, { x: e.x, y: e.y - HANDS, at: e.at, by: e.player, paper: Math.floor(e.at / 5) + e.x });
    },
    /** Draws those in view, whose top left corner is at `cx`, `cy`, and adds their light to `glows`. */
    draw(ctx: CanvasRenderingContext2D, world: World, cx: number, cy: number, w: number, h: number, now: number, still: boolean, glows: Light[]): void {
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
        const shown = Math.min(1, part * 40, (1 - part) * 9);
        ctx.globalAlpha = shown;
        ctx.drawImage(s.image, Math.round(x) - s.ax - Math.round(cx), Math.round(y) - s.ay - Math.round(cy));
        ctx.globalAlpha = 1;
        const r = Math.round(LIGHT[shape]! * Math.sqrt(shown));
        if (r > 1) glows.push({ x, y, r });
      }
    },
  };
}
