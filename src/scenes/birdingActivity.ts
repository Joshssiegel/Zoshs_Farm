import { birdSprite, type BirdPose } from '../art/birds';
import { LOOKS } from '../art/people';
import { dark, ellipse, light } from '../art/sprite';
import { birdImage, itemImage } from '../art/things';
import { MAX_SCARES, offer, resolve, updateBirding, type Birding } from '../logic/birding';
import { BIRDS, BIRD_XP, type Biome, type BirdId } from '../logic/birds';
import { isNight } from '../logic/clock';
import type { FishId } from '../logic/fish';
import { myself } from '../session/session';
import { biomeAt, TILE } from '../world/map';
import type { Activity, Stage } from './activity';
import { drawHeart } from './effects';
import { canvasPaint, line, type Paint } from './pixels';


const PERCH = { x: 58, y: 100 };

/** Making friends with a bird. The rules are in `logic/birding.ts`; the world decides if it stays. */
export function startBirding(stage: Stage, birdId: number, kind: BirdId, chooseFish: (kind: BirdId, choose: (fish: FishId) => void, cancel: () => void) => void): Activity {
  const { session, hud, card, sound, input } = stage;
  const bird = BIRDS[kind];
  const me = myself(session);
  const biome = biomeAt(me.x / TILE, me.y / TILE);
  let birding: Birding = { phase: 'choosing' };
  /** Seconds since the phase or mood last changed. */
  let since = 0;
  let mood = '';

  hud.showTitle(`${bird.name} · ${bird.rarity}`);
  hud.allowCollection(null);
  hud.allowChat(null);
  hud.say('What will you offer it?');

  const begin = (fish: FishId) => {
    birding = offer(kind, fish, Math.floor(Math.random() * 2 ** 32));
    since = 0;
    hud.say('Hold to reach out. Let go when it looks at you!');
  };
  // Let the close-up appear before the list covers it.
  const opening = window.setTimeout(() => chooseFish(kind, begin, stage.leave), 450);

  return {
    get idle() {
      return birding.phase === 'befriended' || birding.phase === 'left';
    },
    press() {
      if (birding.phase === 'left' && since > 0.6) stage.leave();
    },
    update(dt) {
      since += dt;
      const { birding: next, events } = updateBirding(birding, kind, dt, input.holding());
      const nextMood = next.phase === 'approach' ? next.mood : next.phase;
      if (nextMood !== mood) {
        mood = nextMood;
        since = 0;
      }
      birding = next;
      sound.birding(events);
      for (const event of events) {
        if (event.type === 'wary') hud.say('It heard something...');
        else if (event.type === 'scare') hud.say('Oops, too quick! Freeze when it looks.');
        else if (event.type === 'fed' && birding.phase === 'eating') {
          hud.say('It is eating from your hand...');
          session.send({ type: 'feedBird', bird: birdId, fish: birding.fish, scares: event.scares });
        } else if (event.type === 'friend') {
          const count = myself(session).birds[kind] ?? 1;
          hud.say('You made a friend!');
          card.show({
            badge: count === 1 ? 'New friend!' : 'Another friend!',
            name: bird.name,
            image: birdImage(kind),
            info: `${bird.rarity} · +${BIRD_XP[bird.rarity]} XP`,
            detail: bird.about,
            extra: `Rides at ${bird.speed}x speed`,
            buttons: [{ label: 'Welcome home!', act: count === 1 ? () => stage.welcome(kind) : stage.leave }],
          });
        } else if (event.type === 'flew' && birding.phase === 'left') {
          if (birding.fed === false) session.send({ type: 'leaveBird', bird: birdId, scared: true });
          hud.say(birding.fed === null ? 'Something called it away. Tap to go back.' : birding.fed ? 'It flew off, but it will remember that snack. Tap to go back.' : 'You startled it. At least you still have the fish. Tap to go back.');
        }
      }
      if (birding.phase === 'approach' && birding.mood === 'calm' && since === 0) hud.say('Hold to reach out. Let go when it looks at you!');
      if (birding.phase === 'approach' && birding.mood === 'watching' && since === 0) hud.say('It is looking! Hold still.');
    },
    hear(events) {
      for (const e of events) if (e.type === 'befriended' || e.type === 'birdLeft') birding = resolve(birding, e.type === 'befriended');
    },
    draw(ctx, now) {
      drawScene(ctx, kind, birding, mood, since, now, biome, isNight(session.world.clock), LOOKS[me.look].coat, LOOKS[me.look].mitts);
    },
    close() {
      window.clearTimeout(opening);
      session.send({ type: 'leaveBird', bird: birdId, scared: false });
      card.hide();
    },
  };
}

const GROUNDS: Record<Biome, { far: string; near: string; tuft: string }> = {
  meadow: { far: '#7fb56c', near: '#96d080', tuft: '#6fae5f' },
  town: { far: '#7fb56c', near: '#96d080', tuft: '#6fae5f' },
  forest: { far: '#3f7a5a', near: '#74b46f', tuft: '#4f8a52' },
  frost: { far: '#c6d6ec', near: '#eff5fc', tuft: '#c6d6ec' },
  shore: { far: '#4c9fdb', near: '#f5e3b5', tuft: '#dcc287' },
};

function drawBackdrop(p: Paint, biome: Biome, night: boolean): void {
  const g = GROUNDS[biome];
  const dim = (c: string) => (night ? dark(c, 0.55) : c);
  p(0, 0, 90, 160, night ? '#1d2150' : '#ffc9a9');
  p(0, 0, 90, 30, night ? '#171a40' : '#f7b0b8');
  if (night) {
    p(12, 20, 8, 8, '#fdf0c2');
    for (const [x, y] of [[30, 26], [44, 18], [70, 30], [82, 20], [60, 40]] as const) p(x, y, 1, 1, '#fff');
  } else for (const [x, y, w] of [[8, 34, 20], [54, 26, 24]] as const) {
    p(x, y, w, 4, '#fff3e6');
    p(x + 4, y - 3, w - 10, 3, '#fff3e6');
  }
  for (let x = 0; x < 90; x++) {
    const top = 66 + Math.sin(x / 14) * 5;
    p(x, top, 1, 40, dim(g.far));
  }
  if (biome === 'forest' || biome === 'frost' || biome === 'meadow') for (let i = 0; i < 9; i++) {
    const x = i * 11 + 2;
    const h = 20 + ((i * 7) % 12);
    for (let r = 0; r < h; r++) p(x - (r * 6) / h, 72 - h + r, 1 + (r * 12) / h, 1, biome === 'frost' && r < 6 ? dim('#ffffff') : dim(biome === 'frost' ? '#4a8d92' : biome === 'forest' ? '#2f6f56' : '#5aa364'));
  }
  p(0, 88, 90, 72, dim(g.near));
  for (let i = 0; i < 26; i++) {
    const x = (i * 37) % 88;
    const y = 92 + ((i * 53) % 64);
    p(x, y, 1, 3, dim(g.tuft));
    p(x + 2, y - 1, 1, 4, dim(g.tuft));
  }
  // The stump it is standing on.
  p(PERCH.x - 16, PERCH.y, 33, 20, dim('#8a5a3a'));
  p(PERCH.x + 10, PERCH.y, 7, 20, dim('#6b4226'));
  for (const x of [-10, -3, 5]) p(PERCH.x + x, PERCH.y + 5, 1, 13, dim('#6b4226'));
  ellipse(p, PERCH.x, PERCH.y, 17, 5, dim('#e6bd8a'));
  ellipse(p, PERCH.x, PERCH.y, 10, 3, dim('#d3a06c'));
  p(PERCH.x - 19, PERCH.y + 18, 39, 3, dim('#6b4226'));
}

function drawScene(ctx: CanvasRenderingContext2D, kind: BirdId, s: Birding, mood: string, since: number, now: number, biome: Biome, night: boolean, coat: string, mitts: string): void {
  const p = canvasPaint(ctx);
  drawBackdrop(p, biome, night);

  // The bird: turned away and pecking when calm, facing you when it is not.
  const gone = s.phase === 'left' ? since : 0;
  if (gone < 1.4) {
    const watching = mood === 'watching' || mood === 'eating' || mood === 'befriended';
    let pose: BirdPose = 0;
    if (mood === 'calm' || mood === 'choosing') pose = Math.sin(now * 2.6) > 0.2 ? 3 : 0;
    if (mood === 'eating') pose = Math.sin(now * 10) > 0 ? 3 : 0;
    if (gone > 0 || mood === 'befriended') pose = Math.sin(now * (gone ? 40 : 12)) > 0 ? 1 : 2;
    const scared = s.phase === 'approach' && s.startled > 0;
    const sprite = birdSprite(kind, pose, watching && gone === 0 ? 'left' : 'right');
    const x = PERCH.x + (scared ? Math.round(Math.sin(now * 60) * 2) : 0) + gone * gone * 60;
    const y = PERCH.y + 2 - (scared ? 3 : 0) - gone * 80 - (mood === 'befriended' ? Math.abs(Math.sin(now * 6)) * 5 : 0);
    ctx.drawImage(sprite.image, Math.round(x) - sprite.ax, Math.round(y) - sprite.ay);
    const headX = PERCH.x + (watching ? -10 : 10);
    if (mood === 'wary') {
      p(headX - 1, 44, 7, 11, '#33203f');
      p(headX, 45, 5, 9, '#ffd166');
      for (const [dx, dy, w, h] of [[1, 1, 3, 1], [3, 2, 1, 2], [2, 4, 1, 1], [2, 6, 1, 1]] as const) p(headX + dx, 45 + dy, w, h, '#33203f');
    }
    if (mood === 'watching') {
      p(headX - 1, 44, 7, 11, '#33203f');
      p(headX, 45, 5, 9, '#e5484d');
      p(headX + 2, 46, 1, 4, '#fff');
      p(headX + 2, 51, 1, 2, '#fff');
    }
    if (mood === 'befriended') for (let i = 0; i < 3; i++) {
      const t = (now * 0.7 + i / 3) % 1;
      drawHeart(ctx, 36 + i * 14, Math.round(58 - t * 22), '#f0607a');
    }
  }

  // Your arm, reaching in from the corner with the fish.
  if (s.phase === 'approach' || s.phase === 'eating') {
    const reach = s.phase === 'approach' ? s.reach : 1;
    const hx = Math.round(2 + reach * 24);
    const hy = Math.round(140 - reach * 32);
    line(p, -6, 164, hx - 3, hy + 6, dark(coat), 11);
    line(p, -6, 162, hx - 3, hy + 4, coat, 9);
    line(p, hx - 6, hy + 5, hx - 3, hy + 3, light('#fff1d6'), 10);
    const eaten = s.phase === 'eating' ? Math.min(1, s.t / 1.3) : 0;
    const fish = itemImage(s.fish);
    const left = Math.round(fish.width * (1 - eaten));
    if (left > 0) ctx.drawImage(fish, 0, 0, left, fish.height, hx - 4, hy - 13, left, fish.height);
    ellipse(p, hx + 3, hy + 5, 6, 5, dark(mitts));
    ellipse(p, hx + 3, hy + 4, 6, 5, mitts);
    ellipse(p, hx + 8, hy + 1, 2, 3, mitts);
  }

  if (s.phase === 'approach') {
    // How close you are, and how many frights it has left in it.
    p(8, 126, 74, 7, '#fbe8c6');
    p(9, 127, 72, 5, '#6b4226');
    p(9, 127, Math.round(s.reach * 72), 5, s.mood === 'watching' ? '#e5484d' : s.mood === 'wary' ? '#ffd166' : '#7cb342');
    for (let i = 0; i < MAX_SCARES; i++) drawHeart(ctx, 56 + i * 9, 116, i < MAX_SCARES - s.scares ? '#f0607a' : '#8a7a86');
  }
}
