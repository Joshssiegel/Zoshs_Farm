import { asleepSprite, birdSprite, mountSprites, nestledSprite, SEAT, stridePose, type BirdPose } from '../art/birds';
import { homeSprite } from '../art/buildings';
import { foeSprite } from '../art/foes';
import { createGround } from '../art/ground';
import { goneSprite, nodeSprite } from '../art/nature';
import { hugArmSprite, hugSprite, personSprite, seatedSprite, sittingSprite, sleepingSprite, type LOOKS, type Step } from '../art/people';
import { mailboxSprite } from '../art/mail';
import { mix, type Sprite } from '../art/sprite';
import { bedSprite, candleSprite, furnitureSprite, propSprite } from '../art/things';
import { BIRDS, type BirdId } from '../logic/birds';
import { darkness, minuteOfDay } from '../logic/clock';
import { FURNITURE, type FurnitureId } from '../logic/items';
import { questFor, type FoeId } from '../logic/quests';
import { hash2 } from '../logic/random';
import type { NpcId } from '../logic/townsfolk';
import { questView, SWING_SECONDS } from '../world/act';
import { letterFor } from '../world/mail';
import { bedAt, biomeAt, houseFootprint, T, terrainAt, TILE, YARD, type GameMap, type PropKind } from '../world/map';
import { lanternsOwed } from '../world/festival';
import { seatmate, seatOf, seenAt, shareSeat } from '../world/seats';
import { fits, mapOf, nodeGrown } from '../world/space';
import { buddyLook, center, type Dir, type Emote, type Player, type PlayerId, type Target, type World } from '../world/state';
import { facing } from '../world/targets';
import { cheerAt, cheerSprite, wayOut, type Cheer } from './cheers';
import { createEffects, drawHeart, drawText } from './effects';
import { createLanterns } from './lanterns';
import { createLamplight } from './lamplight';
import { canvasPaint, line, type Paint } from './pixels';
import { createYardBirds, DOZED, TUCKED, type YardBird } from './yardBirds';

/** What the player is holding over the ground while decorating. */
export interface Ghost {
  item: FurnitureId;
  x: number;
  y: number;
  ok: boolean;
}

interface Thing {
  /** Where it stands, which decides what is drawn over what. */
  y: number;
  draw(): void;
}

export interface Glow {
  x: number;
  y: number;
  r: number;
  /** Moonlight and the like, without the warm tint. */
  cool?: boolean;
}

/** Follows a little way behind each player whose bird is not being ridden. Only for show. */
interface Follower {
  kind: BirdId;
  x: number;
  y: number;
  moving: boolean;
  /** Tucked in beside someone sitting. */
  settled?: boolean;
}

const LAMP_LIKE: Partial<Record<PropKind, { dy: number; r: number }>> = {
  lamp: { dy: -31, r: 44 }, bigtree: { dy: -42, r: 62 }, stall: { dy: -20, r: 26 },
};
/** The lights strung across the square for the festival, from lamp to lamp. */
const STRINGS = [[59, 38, 66, 34], [66, 34, 73, 38], [59, 46, 59, 38], [73, 38, 73, 46], [59, 46, 66, 48], [66, 48, 73, 46]] as const;
const BULBS = ['#ffd166', '#ff9ab0', '#a5e6ff', '#b8f0a0'];
const DIM_BULBS = BULBS.map((color) => mix(color, '#33203f', 0.35));

const EMOTE_SECONDS = 2.4;

/** How long two people hold each other, how long they take to step together or apart, and how close they get. */
const HUG_SECONDS = 2.2;
const HUG_STEP = 0.22;
const HUG_GAP = 12;
/** Walking off ends a hug, but not before it has been one. */
const HUG_LEAST = 0.8;

/** Seconds between hearts over two people on one seat, and how high up each seat is, in pixels. */
const SEAT_HEARTS = 5;
const SEAT_RISE = { bench: 0, sofa: 3, chair: 3 } as const;
/** How far out from a seat's tiles a bird settles, clear of the arms. */
const SEAT_SIDE = { bench: 16, sofa: 11, chair: 11 } as const;

/** Two people in each other's arms. Only for show: neither has really moved. */
interface Hug {
  left: PlayerId;
  right: PlayerId;
  t: number;
  /** 0 where they stand, 1 in each other's arms. */
  close: number;
  hearts: number;
}

/** A little picture in a speech bubble. */
function drawEmote(ctx: CanvasRenderingContext2D, p: Paint, emote: Emote, x: number, y: number, now: number): void {
  p(x - 8, y - 16, 17, 13, '#33203f');
  p(x - 7, y - 15, 15, 11, '#fff6dc');
  p(x - 1, y - 4, 3, 2, '#33203f');
  p(x, y - 4, 1, 1, '#fff6dc');
  const tick = Math.floor(now * 5) % 2;
  if (emote === 'heart') drawHeart(ctx, x - 3, y - 12 - tick, '#f0607a');
  else if (emote === 'wave') {
    const lean = tick ? 1 : -1;
    p(x - 2, y - 10, 5, 4, '#f2a94f');
    for (const i of [0, 2, 4]) p(x - 2 + i + lean, y - 13, 1, 3, '#f2a94f');
    p(x - 4, y - 9, 2, 1, '#f2a94f');
  } else if (emote === 'laugh') {
    p(x - 4, y - 13, 9, 7, '#ffd166');
    p(x - 3, y - 12 + tick, 2, 1, '#33203f');
    p(x + 2, y - 12 + tick, 2, 1, '#33203f');
    p(x - 2, y - 10, 5, 2 + tick, '#7a3b52');
  } else {
    p(x - 3, y - 8 - tick, 2, 2, '#5b93d8');
    p(x + 2, y - 9 - tick, 2, 2, '#5b93d8');
    p(x - 2, y - 13 - tick, 1, 5, '#5b93d8');
    p(x + 3, y - 14 - tick, 1, 5, '#5b93d8');
    p(x - 2, y - 14 - tick, 6, 2, '#5b93d8');
  }
}

const variantOf = (x: number, y: number) => {
  const r = hash2(x, y, 44);
  // Mostly green, with a few apple, autumn and blossom trees.
  return r < 0.5 ? 0 : r < 0.72 ? 1 : r < 0.9 ? 2 : 3;
};

export function createWorldView() {
  const ground = createGround();
  const effects = createEffects();
  const lanterns = createLanterns();
  const followers = new Map<PlayerId, Follower>();
  const yard = createYardBirds();
  const shaking = new Map<string, number>();
  const emotes = new Map<PlayerId, { emote: Emote; t: number }>();
  let hugs: Hug[] = [];
  let cheers: Cheer[] = [];
  const lamplight = createLamplight();
  /** How far each player is drawn from where they stand, on the way to a seat or back. */
  const shifts = new Map<PlayerId, { x: number; y: number }>();
  /** Seconds until the next heart over two people who share a seat, by the one on the left. */
  const fondness = new Map<PlayerId, number>();
  let walk = 0;
  let snowing = 0;
  let camera = { x: 0, y: 0 };

  /** Which way each bird is going, from how it has moved. Its last way is kept while it stands. */
  const headings = new Map<string, { x: number; y: number; dir: Dir }>();
  const headingOf = (key: string, x: number, y: number, first: Dir): Dir => {
    const h = headings.get(key);
    if (!h || Math.hypot(x - h.x, y - h.y) > 60) {
      headings.set(key, { x, y, dir: h?.dir ?? first });
      return h?.dir ?? first;
    }
    const dx = x - h.x;
    const dy = y - h.y;
    // A couple of pixels at a time, and with a lean towards the way it already faces, so diagonals do not flicker.
    if (Math.hypot(dx, dy) < 2) return h.dir;
    const sideways = h.dir === 'left' || h.dir === 'right';
    const across = Math.abs(dx) * (sideways ? 1.4 : 1) > Math.abs(dy) * (sideways ? 1 : 1.4);
    Object.assign(h, { x, y, dir: across ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down' });
    return h.dir;
  };

  const cameraFor = (map: GameMap, me: { x: number; y: number }, w: number, h: number) => {
    const clamp = (at: number, view: number, size: number) => (size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, at - view / 2)));
    return { x: Math.round(clamp(me.x, w, map.w * TILE)), y: Math.round(clamp(me.y - 10, h, map.h * TILE)) };
  };

  /** Where to draw a player: gliding on to a seat and off it, not jumping. */
  const spotOf = (world: World, player: Player, dt: number, still: boolean) => {
    const to = seenAt(world, player);
    const [x, y] = [to.x - player.x, to.y - player.y];
    const shift = shifts.get(player.id) ?? { x, y };
    const left = still || Math.hypot(x - shift.x, y - shift.y) < 0.5 ? 0 : Math.exp(-14 * dt);
    shifts.set(player.id, { x: x + (shift.x - x) * left, y: y + (shift.y - y) * left });
    return { x: to.x + (shift.x - x) * left, y: to.y + (shift.y - y) * left };
  };

  const followerOf = (world: World, player: Player, dt: number): Follower | null => {
    if (!player.companion || player.riding || player.map !== 'valley') {
      followers.delete(player.id);
      return null;
    }
    let f = followers.get(player.id);
    if (f && f.kind !== player.companion) {
      // Swapped: the new one sets off from where it stood in the yard. The old one is already at home there.
      const kind = player.companion;
      const from = yard.get(`${player.id}:${kind}`) ?? f;
      followers.set(player.id, (f = { kind, x: from.x, y: from.y, moving: false }));
    }
    if (!f || Math.hypot(f.x - player.x, f.y - player.y) > 120) followers.set(player.id, (f = { kind: player.companion, x: player.x - 18, y: player.y - 1, moving: false }));
    // Beside a seat, on its owner's side of it.
    const seat = seatOf(world, player);
    const right = seat && seat.places > 1 && player.seat!.place === seat.places - 1;
    const dx = (seat ? (right ? (seat.x + seat.places) * TILE + SEAT_SIDE[seat.kind] : seat.x * TILE - SEAT_SIDE[seat.kind]) : player.x) - f.x;
    const dy = (seat ? (seat.y + 1) * TILE + 1 : player.y) - f.y;
    const distance = Math.hypot(dx, dy);
    f.moving = distance > (seat ? 1 : f.moving ? 24 : 32);
    f.settled = seat !== null && !f.moving;
    if (f.moving) {
      const step = Math.min(distance, Math.max(40, distance * 2.6) * dt);
      const nx = f.x + (dx / distance) * step;
      const ny = f.y + (dy / distance) * step;
      const map = mapOf(world, 'valley');
      // Birds hop over fences and stumps, but do not walk on water.
      if (terrainAt(map, Math.floor(nx / TILE), Math.floor(ny / TILE)) !== T.water) Object.assign(f, { x: nx, y: ny });
    }
    return f;
  };

  return {
    effects,
    shake: (node: string) => void shaking.set(node, 0.3),
    emote: (player: PlayerId, emote: Emote) => void emotes.set(player, { emote, t: EMOTE_SECONDS }),
    /** A grump has cheered up, thanks to someone standing at `fromX`. */
    cheer(world: World, kind: FoeId, x: number, y: number, fromX: number) {
      cheers.push({ kind, x, y, way: wayOut(x, y, fromX, (tx, ty) => fits(world, 'valley', tx, ty)), since: null, hearts: 0 });
    },
    wish: lanterns.release,
    /** Both people hear of a hug, so this may be called twice for one. */
    hug(a: Player, b: Player) {
      if (shareSeat(a, b)) {
        // Already side by side, so it takes no more than hearts, all at once.
        fondness.set((a.seat!.place < b.seat!.place ? a : b).id, -1);
        return;
      }
      const again = hugs.find((g) => (g.left === a.id && g.right === b.id) || (g.left === b.id && g.right === a.id));
      if (again) {
        if (again.t > HUG_LEAST) Object.assign(again, { t: HUG_STEP, hearts: 0 });
        return;
      }
      hugs = hugs.filter((g) => ![g.left, g.right].some((id) => id === a.id || id === b.id));
      const [left, right] = a.x < b.x || (a.x === b.x && a.id < b.id) ? [a, b] : [b, a];
      hugs.push({ left: left.id, right: right.id, t: 0, close: 0, hearts: 0 });
    },
    get camera() {
      return camera;
    },
    /** The bird at home that the player has walked up to. */
    friendNear(me: Player): Target | null {
      if (me.map !== 'valley') return null;
      const ahead = facing(me);
      let best: YardBird | null = null;
      let nearest = 24;
      for (const bird of yard.values()) {
        const distance = Math.hypot(bird.x - me.x - ahead.x * 10, bird.y - me.y - ahead.y * 10);
        if (distance < nearest) [best, nearest] = [bird, distance];
      }
      return best && { type: 'friend', owner: best.owner, kind: best.kind };
    },
    /** Hearts for a bird at home. One that is asleep manages a single drowsy one, and sleeps on. Says whether it is asleep. */
    pet(me: Player, owner: PlayerId, kind: BirdId): boolean {
      const bird = yard.get(`${owner}:${kind}`);
      if (!bird || bird.doze < DOZED) {
        effects.hearts(me.x, me.y - 30);
        return false;
      }
      // Beside the pointer, not under it.
      effects.heart(bird.x + (yard.wall === 'right' ? -11 : 11), bird.y - 20, true);
      return true;
    },

    draw(ctx: CanvasRenderingContext2D, w: number, h: number, world: World, meId: PlayerId, now: number, dt: number, target: Target | null, ghost: Ghost | null, still: boolean): void {
      const me = world.players[meId]!;
      const map = mapOf(world, me.map);
      const spots = new Map(Object.values(world.players).map((one) => [one.id, spotOf(world, one, dt, still)]));
      const mySpot = spots.get(meId)!;
      camera = cameraFor(map, mySpot, w, h);
      const { x: cx, y: cy } = camera;
      const p = canvasPaint(ctx);
      const dark = darkness(world.clock);
      const things: Thing[] = [];
      /** Signs for the player, drawn last so the night does not dim them. */
      const marks: (() => void)[] = [];
      const glows: Glow[] = [];
      /** Bulbs on strings, drawn over the night so they keep their colours. */
      const bulbs: [x: number, y: number, color: string][] = [];
      walk += dt;
      const stride = (Math.floor(walk * 7) % 2 ? 1 : 2) as 1 | 2;
      if (headings.size > 200) headings.clear();

      ctx.fillStyle = '#1d2150';
      ctx.fillRect(0, 0, w, h);
      ground.draw(ctx, map, cx, cy, w, h);

      lamplight.begin(w, h, dark);
      const stamp = (s: Sprite, x: number, y: number, living = false) => {
        const [left, top] = [Math.round(x) - s.ax - cx, Math.round(y) - s.ay - cy];
        ctx.drawImage(s.image, left, top);
        lamplight.saw(s.image, left, top, living, ctx.globalAlpha);
      };
      /** People and creatures, who keep their own colours in lamplight. */
      const figure = (s: Sprite, x: number, y: number) => stamp(s, x, y, true);
      const seen = (x: number, y: number, room = 60) => x > cx - room && x < cx + w + room && y > cy - room && y < cy + h + room + 40;
      const shadow = (x: number, y: number, half: number) => {
        ctx.fillStyle = 'rgba(51, 32, 63, 0.2)';
        ctx.fillRect(Math.round(x - half - cx), Math.round(y - 2 - cy), half * 2, 3);
        ctx.fillRect(Math.round(x - half + 2 - cx), Math.round(y - 3 - cy), half * 2 - 4, 5);
      };
      /** Tall things fade when they would hide the player. */
      const tall = (s: Sprite, x: number, y: number, shift = 0) => {
        const hides = mySpot.y < y - 3 && mySpot.y > y - s.h + 12 && Math.abs(mySpot.x - x) < s.w / 2 + 2;
        things.push({ y, draw: () => {
          if (hides) ctx.globalAlpha = 0.5;
          stamp(s, x + shift, y);
          ctx.globalAlpha = 1;
        } });
      };

      if (map.id === 'valley') {
        drawWater(map);
        for (const node of map.nodes) {
          const x = center(node.x);
          const y = node.y * TILE + TILE - 2;
          if (!seen(x, y)) continue;
          if (!nodeGrown(world, node.id)) {
            const left = goneSprite(node.kind);
            if (left) things.push({ y: y - 4, draw: () => stamp(left, x, y) });
            continue;
          }
          const left = shaking.get(node.id) ?? 0;
          if (left > 0) shaking.set(node.id, left - dt);
          const trees = node.kind === 'tree' || node.kind === 'pine' || node.kind === 'frostpine';
          shadow(x, y, trees ? 11 : 9);
          tall(nodeSprite(node.kind, node.kind === 'tree' ? variantOf(node.x, node.y) : hash2(node.x, node.y, 44) < 0.5 ? 0 : 1), x, y, left > 0 ? Math.round(Math.sin(left * 50) * 1.5) : 0);
          if (node.kind === 'crystal') glows.push({ x, y: y - 8, r: 18, cool: true });
        }
        for (const prop of map.props) {
          const x = (prop.x + prop.w / 2) * TILE;
          const y = (prop.y + prop.h) * TILE - 1;
          if (!seen(x, y, 90)) continue;
          if (prop.w < 4) shadow(x, y, prop.w * 7);
          const flag = prop.kind === 'mailbox' && letterFor(me) !== null;
          // Enough light to see the flag by.
          if (flag) glows.push({ x: x + 3, y: y - 24, r: 18 });
          tall(prop.kind === 'mailbox' ? mailboxSprite(flag) : propSprite(prop.kind, variantOf(prop.x, prop.y), world.festival), x, y);
          const lamp = LAMP_LIKE[prop.kind];
          if (lamp) glows.push({ x, y: y + lamp.dy, r: lamp.r });
          // Its star.
          if (prop.kind === 'bigtree' && world.festival) glows.push({ x, y: y - 94, r: 16, cool: true });
          if (prop.w >= 5) for (const side of [-0.32, 0.32]) glows.push({ x: x + side * prop.w * TILE, y: y - 14, r: 22 });
        }
        drawHome();
        for (const npc of map.npcs) drawNpc(npc.id, center(npc.x), npc.y * TILE + 14);
        for (const foe of world.foes) {
          if (!seen(foe.x, foe.y)) continue;
          const big = foe.kind === 'bigGrump';
          const hop = foe.mode === 'windup' ? 2 : foe.vx || foe.vy ? ((Math.floor(now * 5 + foe.id) % 2) as 0 | 1) : 0;
          const shiver = foe.mode === 'windup' ? Math.round(Math.sin(now * 45)) : 0;
          things.push({ y: foe.y, draw: () => {
            shadow(foe.x, foe.y, big ? 18 : 9);
            figure(foeSprite(foe.kind, hop, foe.hurt > 0.12), foe.x + shiver, foe.y);
          } });
          if (foe.mode === 'windup') marks.push(() => drawText(ctx, '!', Math.round(foe.x - cx) - 1, Math.round(foe.y - cy) - (big ? 58 : 36), '#ffd166'));
          if (foe.kind !== 'grumpkin') glows.push({ x: foe.x, y: foe.y - 8, r: big ? 40 : 18 });
        }
        drawCheers();
        for (const bird of world.wild) {
          if (!seen(bird.x, bird.y)) continue;
          const hopping = bird.rest <= 0 && !bird.meeting;
          const pose: BirdPose = hopping ? stridePose(walk) : bird.rest > 1 && Math.sin(now * 3 + bird.id) > 0.75 ? 3 : 0;
          const side = bird.facing < 0 ? 'left' : 'right';
          // It turns side on to whoever is offering it a fish.
          const dir = headingOf(`w${bird.id}`, bird.x, bird.y, side);
          drawBird(bird.kind, bird.x, bird.y, pose, bird.meeting ? side : dir);
        }
        drawYardBirds();
      } else {
        const bed = bedAt(world.home.tier);
        tall(bedSprite(), center(bed.x), (bed.y + 2) * TILE - 1);
        // Every home has a light of its own, even before there is a lamp.
        const candle = bed.y * TILE - 7;
        stamp(candleSprite(dark <= 0 ? 0 : !still && Math.sin(now * 5) + Math.sin(now * 7.3) > 0.8 ? 2 : 1), center(bed.x), candle);
        glows.push({ x: center(bed.x), y: candle - 12, r: 36 });
      }

      for (const placed of world.home.placed) {
        if (placed.map !== me.map) continue;
        const def = FURNITURE[placed.item];
        const s = furnitureSprite(placed.item);
        const x = (placed.x + def.w / 2) * TILE;
        const y = (placed.y + def.h) * TILE - 1;
        if (placed.item === 'rug') stamp(s, x, y);
        else things.push({ y: def.solid ? y : y - 10, draw: () => stamp(s, x, y) });
        if (def.glows) glows.push({ x, y: y - 14, r: 40 });
        if (placed.item === 'perch' && me.companion && me.map === 'house') {
          const bird = me.companion;
          things.push({ y: y + 0.5, draw: () => figure(birdSprite(bird, Math.sin(now * 0.7) > 0.8 ? 1 : 0, 'right'), x, y - 17) });
        }
      }

      moveHugs();
      for (const player of Object.values(world.players)) if (player.map === me.map) drawPlayer(player);
      for (const hug of hugs) drawHug(hug);

      things.sort((a, b) => a.y - b.y);
      for (const thing of things) thing.draw();
      if (map.id === 'valley' && world.festival) drawStrings();

      if (map.id === 'valley') lanterns.draw(ctx, world, cx, cy, w, h, now, still, glows, [...spots.values(), ...map.npcs.map((n) => ({ x: center(n.x), y: n.y * TILE + 14 }))]);
      effects.draw(ctx, cx, cy, dt);
      if (!still && map.id === 'valley') drawWeather();
      drawLight();
      for (const [x, y, color] of bulbs) p(x, y, 3, 4, color);
      effects.draw(ctx, cx, cy, dt, true);
      for (const mark of marks) mark();
      if (ghost) drawGhost(ghost);
      else drawPointer();

      function drawWater(m: GameMap): void {
        for (let ty = Math.floor(cy / TILE); ty <= (cy + h) / TILE; ty++) {
          for (let tx = Math.floor(cx / TILE); tx <= (cx + w) / TILE; tx++) {
            if (terrainAt(m, tx, ty) !== T.water || terrainAt(m, tx, ty - 1) !== T.water || terrainAt(m, tx + 1, ty) !== T.water) continue;
            const r = hash2(tx, ty, 51);
            if (r > 0.3) continue;
            const phase = still ? 1 : Math.sin(now * 1.1 + r * 90);
            if (phase < 0.1) continue;
            const length = Math.round(4 + phase * 6);
            p(tx * TILE + 2 + Math.round(Math.sin(now * 0.6 + tx) * 2) - cx, ty * TILE + Math.round(r * 40) - cy, length, 1, '#9fd8f6');
          }
        }
      }

      function drawHome(): void {
        const { tier } = world.home;
        const f = houseFootprint(tier);
        const x = (f.x + f.w / 2) * TILE;
        const y = (f.y + f.h) * TILE - 1;
        if (!seen(x, y, 110)) return;
        if (tier === 0) shadow(x, y, 26);
        tall(homeSprite(tier), x, y);
        if (tier === 0) glows.push({ x, y: y - 10, r: 22 });
        else for (const side of [-0.32, 0.32]) glows.push({ x: x + side * f.w * TILE, y: y - 14, r: 24 });
        if (tier >= 2 && !still) things.push({ y: y + 1, draw: () => {
          const s = homeSprite(tier);
          for (let i = 0; i < 4; i++) {
            const t = (now * 0.35 + i / 4) % 1;
            const size = 2 + Math.round(t * 4);
            p(x + s.w / 2 - 19 - cx + Math.sin(t * 5 + i) * 3, y - s.h + 3 - t * 26 - cy, size, size, `rgba(255, 250, 245, ${0.6 * (1 - t)})`);
          }
        } });
        if (tier === 3) glows.push({ x, y: y - 40, r: 46 });
      }

      function drawCheers(): void {
        cheers = cheers.filter((cheer) => {
          const look = cheerAt(cheer.kind, cheer.way, now - (cheer.since ??= now), still);
          if (!look) return false;
          const big = cheer.kind === 'bigGrump';
          const x = cheer.x + look.dx;
          const y = cheer.y + look.dy;
          if (look.hearts > cheer.hearts) {
            cheer.hearts = look.hearts;
            effects.heart(x + (look.hearts % 2 ? -1 : 1) * (big ? 14 : 6), y - (big ? 40 : 22));
          }
          things.push({ y, draw: () => {
            ctx.globalAlpha = look.alpha;
            shadow(x, y, big ? 18 : 9);
            figure(cheerSprite(cheer.kind, look), x, y - look.up);
            ctx.globalAlpha = 1;
          } });
          if (cheer.kind !== 'grumpkin') glows.push({ x, y: y - 8, r: (big ? 40 : 18) * look.alpha });
          return true;
        });
      }

      function drawBird(kind: BirdId, x: number, y: number, pose: BirdPose, dir: Dir): void {
        things.push({ y, draw: () => {
          shadow(x, y, 9);
          figure(birdSprite(kind, still && pose === 3 ? 0 : pose, dir), x, y);
        } });
        if (kind === 'swan' || kind === 'peacock') glows.push({ x, y: y - 12, r: 24, cool: true });
      }

      /** Birds you have befriended potter about the yard when they are not out with you, and stop for a visitor. */
      function drawYardBirds(): void {
        if (!seen(center(YARD.x + 8), center(YARD.y + 9), 160)) {
          yard.clear();
          return;
        }
        const cameFrom = (owner: PlayerId, kind: BirdId) => {
          const f = followers.get(owner);
          return f?.kind === kind ? { x: f.x, y: f.y } : null;
        };
        for (const bird of yard.move(world, me, dt, still, cameFrom)) {
          if (bird.doze > 0 || bird.fade > 0) {
            drawSleeper(bird);
            continue;
          }
          const { kind, going } = bird;
          const visited = !going && Math.hypot(me.x - bird.x, me.y - bird.y) < 40;
          const heading = headingOf(`y${bird.owner}:${kind}`, bird.x, bird.y, 'right');
          const [mx, my] = [me.x - bird.x, me.y - bird.y];
          const dir = !visited ? heading : Math.abs(mx) > Math.abs(my) ? (mx < 0 ? 'left' : 'right') : my < 0 ? 'up' : 'down';
          drawBird(kind, bird.x, bird.y, going ? stridePose(walk) : !visited && Math.sin(now * 2 + bird.phase) > 0.7 ? 3 : 0, dir);
        }
      }

      /** A yard bird in the heap by the house, or on its way into or out of it. */
      function drawSleeper(bird: YardBird): void {
        const { kind, x, y, doze, phase } = bird;
        const asleep = doze >= DOZED;
        const breath = asleep && !still && Math.sin(now * 1.6 + phase) > 0.3 ? 1 : 0;
        // Getting up, it has a good stretch first. The others lie on their neighbours, not under them.
        const s = asleep ? asleepSprite(kind, breath, yard.wall) : doze > TUCKED ? nestledSprite(kind) : birdSprite(kind, !still && doze > 0.15 ? 1 : 0, yard.wall);
        things.push({ y: y + (bird.place ?? 0) * 0.01, draw: () => {
          ctx.globalAlpha = Math.abs(1 - bird.fade * 2);
          shadow(x, y, 10);
          figure(s, x, y);
          ctx.globalAlpha = 1;
        } });
        if (kind === 'peacock') glows.push({ x, y: y - 10, r: 24, cool: true });
        if (!asleep || bird.fade > 0) return;
        // Together they make a warm glow, enough to tell who is who.
        glows.push({ x, y: y - 8, r: 21 });
        // A small z now and then, from one and then another.
        const t = still ? 0.4 : ((now * 0.4 + phase) % 3.4);
        if (t < 1 && (!still || (bird.place ?? 0) % 3 === 0)) marks.push(() => drawText(ctx, 'z', Math.round(x - cx + (yard.wall === 'right' ? 5 : -7) + t * 6 + Math.sin(t * 6) * 1.5), Math.round(y - cy - 24 - t * 13), '#c9e6ff'));
      }

      function drawNpc(id: NpcId, x: number, y: number): void {
        if (!seen(x, y)) return;
        const near = Math.hypot(me.x - x, me.y - y) < 46;
        const glance = Math.floor(now / 3 + hash2(x, y, 7) * 10) % 5;
        const dx = me.x - x;
        const dy = me.y - y;
        const dir = near ? (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down') : glance === 0 ? 'left' : glance === 1 ? 'right' : 'down';
        const look: keyof typeof LOOKS = id === 'buddy' ? buddyLook(world) : id;
        things.push({ y, draw: () => {
          shadow(x, y, 7);
          figure(personSprite(look, dir, 0), x, y);
        } });
        // The host of the festival is not to be left in the dark.
        if (id === 'maple' && world.festival) glows.push({ x, y: y - 18, r: 30 });
        const quest = questFor(id, me.quests, questView(world, me));
        const owed = id === 'maple' && lanternsOwed(world);
        if ((!quest || quest.status === 'active') && !owed) return;
        const bounce = still ? 0 : Math.round(Math.sin(now * 4) * 1.5);
        marks.push(() => drawMark(Math.round(x - cx), Math.round(y - cy) - 48 + bounce, quest?.status !== 'offer'));
      }

      function drawMark(x: number, y: number, ready: boolean): void {
        const color = ready ? '#7be08a' : '#ffd166';
        p(x - 4, y - 1, 9, 13, '#33203f');
        p(x - 5, y, 11, 11, '#33203f');
        p(x - 4, y, 9, 11, color);
        if (ready) {
          p(x - 2, y + 6, 2, 2, '#33203f');
          p(x, y + 5, 2, 2, '#33203f');
          p(x + 1, y + 3, 2, 2, '#33203f');
        } else {
          p(x - 1, y + 2, 3, 4, '#33203f');
          p(x - 1, y + 7, 3, 2, '#33203f');
        }
      }

      function drawPlayer(player: Player): void {
        const { dir } = player;
        const { x, y } = spots.get(player.id)!;
        const seat = seatOf(world, player);
        const inBed = player.abed !== null && player.map === 'house';
        const f = followerOf(world, player, dt);
        yard.delete(`${player.id}:${player.companion}`);
        if (f?.settled) things.push({ y: f.y, draw: () => {
          shadow(f.x, f.y, 9);
          figure(nestledSprite(f.kind), f.x, f.y);
        } });
        else if (f) drawBird(player.companion!, f.x, f.y, f.moving ? stridePose(walk) : Math.sin(now * 1.3) > 0.92 ? 3 : 0, headingOf(`f${player.id}`, f.x, f.y, 'right'));
        glows.push({ x, y: y - 12, r: 34, cool: true });
        const head = Math.round(y - cy) - (player.riding && player.companion ? 34 + SEAT[player.companion] : 40) - (player === me ? 0 : 9);
        const feeling = emotes.get(player.id);
        if (feeling && (feeling.t -= dt) > 0) marks.push(() => drawEmote(ctx, p, feeling.emote, Math.round(x - cx), head, now));
        else if (player.abed) marks.push(() => {
          for (let i = 0; i < 3; i++) {
            const t = (now * 0.5 + i / 3) % 1;
            drawText(ctx, 'z', Math.round(x - cx + (inBed ? -6 : 14) + t * 10 + Math.sin(t * 6) * 2), Math.round(head + 8 - t * 16), '#c9e6ff');
          }
        });
        else if (player.busy && player !== me) marks.push(() => drawText(ctx, '...'.slice(0, 1 + (Math.floor(now * 2) % 3)), Math.round(x - cx) - 5, head, '#fff6dc'));
        // Blink while safe after a knock.
        if (player.safe > 0 && player.hearts > 0 && Math.floor(now * 12) % 2 && !player.busy && player.safe < 1.2) return;
        // `drawHug` draws them, and the bird they hopped off.
        if (hugs.some((g) => g.left === player.id || g.right === player.id)) return;
        if (inBed) {
          things.push({ y: y + 4, draw: () => figure(sleepingSprite(player.look), x, y - 15) });
          return;
        }
        if (seat) {
          drawSitting(player, seat.kind, x, y);
          return;
        }
        things.push({ y, draw: () => {
          if (player.riding && player.companion) {
            const pose = player.moving ? stridePose(walk, BIRDS[player.companion].speed) : 0;
            const { behind, front } = mountSprites(player.companion, pose, dir);
            const back = dir === 'left' ? 3 : dir === 'right' ? -3 : pose === 1 ? -1 : pose === 2 ? 1 : 0;
            shadow(x, y, 10);
            figure(behind, x, y);
            figure(seatedSprite(player.look, dir), x + back, y - SEAT[player.companion] + (dir === 'down' ? -2 : 3) - (pose ? 1 : 0));
            if (front) figure(front, x, y);
            return;
          }
          shadow(x, y, 7);
          const step: Step = player.moving ? stride : 0;
          const swinging = player.swing > 0;
          if (swinging && dir === 'up') drawTool(player);
          figure(personSprite(player.look, dir, step), x, y);
          if (swinging && dir !== 'up') drawTool(player);
        } });
      }

      function drawSitting(player: Player, kind: keyof typeof SEAT_RISE, x: number, y: number): void {
        const mate = seatmate(world, player);
        const left = player.seat!.place === 0;
        if (!mate) fondness.delete(player.id);
        else if (left) {
          const wait = (fondness.get(player.id) ?? 1) - dt;
          fondness.set(player.id, wait > 0 ? wait : SEAT_HEARTS);
          // From above their name tags.
          if (wait < -0.5) effects.hearts(x + 8, y - 56, true);
          else if (wait <= 0) effects.heart(x + 8, y - 56, true);
        }
        // Now and then a foot swings.
        const kick = Math.floor(now * 3 + hash2(player.seat!.x, player.seat!.place, 3) * 20) % 16;
        const step: Step = still || kick > 3 ? 0 : kick % 2 ? 1 : 2;
        // Just after the seat itself.
        things.push({ y: y + 0.5, draw: () => figure(sittingSprite(player.look, step, mate ? (left ? 1 : -1) : 0), x, y - SEAT_RISE[kind]) });
      }

      function moveHugs(): void {
        hugs = hugs.filter((hug) => {
          const a = world.players[hug.left];
          const b = world.players[hug.right];
          if (!a || !b || a.map !== me.map || b.map !== me.map || Math.hypot(a.x - b.x, a.y - b.y) > 70) return false;
          hug.t += dt;
          const over = hug.t > HUG_SECONDS || (hug.t > HUG_LEAST && (a.moving || b.moving));
          if (over) hug.t = Math.max(hug.t, HUG_SECONDS);
          hug.close = still ? (over ? 0 : 1) : Math.max(0, Math.min(1, hug.close + ((over ? -1 : 1) * dt) / HUG_STEP));
          // Hearts when they meet, and again half way.
          if (hug.close === 1 && hug.t > hug.hearts * 1.1) {
            hug.hearts += 1;
            effects.hearts((a.x + b.x) / 2, (a.y + b.y) / 2 - 36);
          }
          return !over || hug.close > 0;
        });
      }

      function drawHug({ left, right, t, close }: Hug): void {
        const a = world.players[left]!;
        const b = world.players[right]!;
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const held = close === 1;
        // A slow rock from side to side, and a squeeze now and then.
        const sway = held && !still ? Math.round(Math.sin(t * 5)) : 0;
        const gap = HUG_GAP - (held && !still && Math.sin(t * 5 + 1) > 0.6 ? 1 : 0);
        const place = (player: Player, side: -1 | 1) => ({
          look: player.look,
          dir: side < 0 ? ('right' as const) : ('left' as const),
          x: player.x + (midX + (side * gap) / 2 - player.x) * close + sway,
          y: player.y + (midY - player.y) * close,
        });
        const both = [place(a, -1), place(b, 1)];
        const front = Math.max(...both.map((one) => one.y));
        // A bird that was being ridden stands aside, behind them.
        [a, b].forEach((player, i) => {
          if (player.riding && player.companion) drawBird(player.companion, both[i]!.x + (i ? 17 : -17) * close, front - 3, 0, both[i]!.dir);
        });
        things.push({ y: front, draw: () => {
          for (const { x, y } of both) shadow(x, y, 7);
          for (const { look, dir, x, y } of [...both].sort((one, two) => one.y - two.y)) figure(held ? hugSprite(look, dir) : personSprite(look, dir, stride), x, y);
          if (held) both.forEach(({ look, dir, x, y }, i) => figure(hugArmSprite(look, dir, i === 1), x, y));
        } });
      }

      function drawTool(player: Player): void {
        const t = 1 - player.swing / SWING_SECONDS;
        const facing = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[player.dir];
        const spin = player.dir === 'left' ? -1 : 1;
        const angle = facing + spin * (-1.7 + Math.min(1, t * 1.6) * 2.6);
        const hx = player.x - cx + Math.cos(facing) * 5;
        const hy = player.y - 11 - cy + Math.sin(facing) * 3;
        const tip = (r: number) => [hx + Math.cos(angle) * r, hy + Math.sin(angle) * r] as const;
        line(p, ...tip(2), ...tip(13), '#6b4226', 2);
        const color = ['#c9c5cf', '#8ecae6', '#c9f0ff'][player.tools]!;
        line(p, ...tip(12), ...tip(17), '#33203f', 5);
        line(p, ...tip(12), ...tip(16), color, 3);
        // The sweep of the swing.
        for (let i = 1; i < 5; i++) {
          const a = angle - spin * i * 0.22;
          p(hx + Math.cos(a) * 17, hy + Math.sin(a) * 17, 2, 2, `rgba(255, 255, 255, ${0.7 - i * 0.14})`);
        }
      }

      function drawStrings(): void {
        STRINGS.forEach(([x0, y0, x1, y1], s) => {
          const steps = 14;
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = center(x0 + (x1 - x0) * t) - cx;
            const y = y0 * TILE - 20 + (y1 - y0) * TILE * t + Math.sin(t * Math.PI) * 12 - cy;
            p(x, y - 1, 2, 1, '#4a4460');
            const on = still || Math.sin(now * 2 + i * 1.7 + s) > -0.6;
            bulbs.push([x, y, (on ? BULBS : DIM_BULBS)[(i + s) % 4]!]);
            if (i % 3 === 1) glows.push({ x: x + cx, y: y + cy, r: 22 });
          }
        });
      }

      function drawWeather(): void {
        const cold = biomeAt(me.x / TILE, me.y / TILE) === 'frost' ? 1 : 0;
        snowing += (cold - snowing) * Math.min(1, dt * 0.8);
        const drift = (i: number, vx: number, vy: number, wave: number) => {
          const x = hash2(i, 1, 71) * w + now * vx + Math.sin(now * 0.9 + i) * wave - cx;
          const y = hash2(i, 2, 71) * h + now * vy - cy;
          return [((x % w) + w) % w, ((y % h) + h) % h] as const;
        };
        const flakes = Math.round(((w * h) / 1100) * snowing);
        for (let i = 0; i < flakes; i++) {
          const [x, y] = drift(i, -7, 16 + (i % 5) * 4, 6);
          p(x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2, '#ffffff');
        }
        if (snowing > 0.5) return;
        if (dark > 0.6) {
          for (let i = 0; i < 12; i++) {
            const [x, y] = drift(i, 3, 2, 14);
            if (Math.sin(now * 1.7 + i * 2) > 0) {
              p(x, y, 2, 2, '#f3ff9a');
              glows.push({ x: x + cx, y: y + cy, r: 7 });
            }
          }
        } else {
          for (let i = 0; i < 7; i++) {
            const [x, y] = drift(i, 11, 9, 16);
            p(x, y, Math.sin(now * 3 + i) > 0 ? 3 : 2, 2, ['#f6bfcd', '#f2a94f', '#fff6dc'][i % 3]!);
          }
        }
      }

      function drawLight(): void {
        const minute = minuteOfDay(world.clock);
        const dusk = map.id === 'house' ? 0 : Math.max(0, 1 - Math.abs(minute - 19 * 60) / 80, 1 - Math.abs(minute - 6 * 60) / 60);
        if (dusk > 0) {
          ctx.fillStyle = `rgba(255, 130, 90, ${0.17 * dusk})`;
          ctx.fillRect(0, 0, w, h);
        }
        lamplight.draw(ctx, w, h, map, cx, cy, dark, glows);
      }

      function drawPointer(): void {
        if (!target || me.busy || target.type === 'water' || target.type === 'leave') return;
        let x: number;
        let y: number;
        if (target.type === 'node') {
          const node = map.nodes.find((n) => n.id === target.id)!;
          [x, y] = [center(node.x), node.y * TILE - (node.kind === 'rock' || node.kind === 'bush' || node.kind === 'crystal' ? 12 : 40)];
        } else if (target.type === 'bird') {
          const bird = world.wild.find((b) => b.id === target.id);
          if (!bird) return;
          [x, y] = [bird.x, bird.y - 44];
        } else if (target.type === 'friend') {
          const bird = yard.get(`${target.owner}:${target.kind}`);
          if (!bird) return;
          [x, y] = [bird.x, bird.y - (bird.doze > 0 ? 32 : 44)];
        } else if (target.type === 'enter') [x, y] = [center(map.door.x), map.door.y * TILE - 30];
        else return;
        const bounce = still ? 0 : Math.round(Math.sin(now * 5) * 1.5);
        const sx = Math.round(x - cx);
        const sy = Math.round(y - cy) + bounce;
        for (let i = 0; i < 5; i++) p(sx - 5 + i, sy - 1 + i, 11 - i * 2, 1, '#33203f');
        for (let i = 0; i < 4; i++) p(sx - 3 + i, sy - 1 + i, 7 - i * 2, 1, '#fff6dc');
      }

      function drawGhost(g: Ghost): void {
        const def = FURNITURE[g.item];
        p(g.x * TILE - cx, g.y * TILE - cy, def.w * TILE, def.h * TILE, g.ok ? 'rgba(123, 224, 138, 0.45)' : 'rgba(229, 72, 77, 0.45)');
        ctx.globalAlpha = 0.75;
        stamp(furnitureSprite(g.item), (g.x + def.w / 2) * TILE, (g.y + def.h) * TILE - 1);
        ctx.globalAlpha = 1;
      }
    },
  };
}


export type WorldView = ReturnType<typeof createWorldView>;
