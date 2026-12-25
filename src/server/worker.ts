import { DurableObject } from 'cloudflare:workers';
import { createRoom, foundFarm, readFarm, type Link, type Room } from './room';

/**
 * What runs on Cloudflare. The game's files are served without coming here; only `/farms` does.
 *
 * - `POST /farms` shares a farm and answers `{ code, key }`.
 * - `GET /farms/CODE` says whose farm it is and who is there.
 * - `GET /farms/CODE/live` is the WebSocket that `Room` talks over.
 *
 * Knowing a farm's code is what lets you in, so codes are long and never logged here.
 */
interface Env {
  FARMS: DurableObjectNamespace<Farm>;
  ASSETS: Fetcher;
}

const TICK_MS = 50;
/** Seconds between saves when something has happened, and when only time has passed. */
const SAVE_SOON = 5;
const SAVE_ANYWAY = 60;
const MAX_UPLOAD = 200_000;

/** No letters or digits that look alike. 31 of them, 12 times over, is far too many to guess. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE = /^[a-hj-kmnp-z2-9]{12}$/;

function randomText(length: number): string {
  let out = '';
  // Bytes past the last full set of letters are thrown away, so every letter is as likely.
  while (out.length < length) for (const byte of crypto.getRandomValues(new Uint8Array(length))) if (byte < 248 && out.length < length) out += LETTERS[byte % 31];
  return out;
}

const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const [, root, code, what, ...rest] = url.pathname.split('/');
    if (root !== 'farms') return env.ASSETS.fetch(request);
    // Browsers always say where a socket or a post comes from. Other sites have no business here.
    const origin = request.headers.get('origin');
    if (origin !== null && URL.parse(origin)?.host !== url.host) return answer({ error: 'origin' }, 403);

    if (code === undefined && request.method === 'POST') {
      const text = await request.text();
      if (text.length > MAX_UPLOAD) return answer({ error: 'size' }, 413);
      const made = randomText(12);
      const key = randomText(24);
      const ok = await env.FARMS.getByName(made).found(text, key);
      return ok ? answer({ code: made, key }) : answer({ error: 'farm' }, 400);
    }
    if (code === undefined || !CODE.test(code) || rest.length > 0 || request.method !== 'GET') return answer({ error: 'missing' }, 404);
    const farm = env.FARMS.getByName(code);
    if (what === 'live') return farm.fetch(request);
    if (what !== undefined) return answer({ error: 'missing' }, 404);
    const about = await farm.about();
    return about ? answer(about) : answer({ error: 'missing' }, 404);
  },
} satisfies ExportedHandler<Env>;

/** One shared farm: a `Room`, a place to keep it, and a clock that runs while anyone is there. */
export class Farm extends DurableObject<Env> {
  private room: Room | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private last = 0;
  private sinceSave = 0;
  private dirty = false;

  /** Stores a new farm. */
  found(text: string, key: string): boolean {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return false;
    }
    const farm = foundFarm(raw, key);
    if (!farm || this.ctx.storage.kv.get('farm') !== undefined) return false;
    this.ctx.storage.kv.put('farm', JSON.stringify(farm));
    return true;
  }

  about(): { farm: string; here: string[] } | null {
    const farm = this.stored();
    return farm && { farm: farm.name, here: this.room?.names() ?? [] };
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('upgrade') !== 'websocket') return answer({ error: 'upgrade' }, 426);
    if (!this.room) {
      const farm = this.stored();
      if (!farm) return answer({ error: 'missing' }, 404);
      this.room = createRoom(farm, () => randomText(24), Date.now, () => this.save());
    }
    const room = this.room;
    const { 0: theirs, 1: ours } = new WebSocketPair();
    const link: Link = {
      send(text) {
        try {
          ours.send(text);
        } catch {
          // Already gone. The close event tidies up.
        }
      },
      close() {
        try {
          ours.close(1000);
        } catch {
          // As above.
        }
      },
    };
    ours.accept();
    ours.addEventListener('message', (e) => {
      room.receive(link, typeof e.data === 'string' ? e.data : '');
      this.wind();
    });
    const gone = () => {
      room.leave(link);
      this.wind();
    };
    ours.addEventListener('close', () => {
      link.close();
      gone();
    });
    ours.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: theirs });
  }

  private stored() {
    const text = this.ctx.storage.kv.get<string>('farm');
    return text === undefined ? null : readFarm(JSON.parse(text));
  }

  /** Runs the clock while someone is here, and stops it, so that it costs nothing, when they have gone. */
  private wind(): void {
    const { room } = this;
    if (!room) return;
    if (room.here > 0 && this.timer === null) {
      this.last = Date.now();
      this.timer = setInterval(() => this.tick(), TICK_MS);
    } else if (room.here === 0 && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
      this.save();
    }
  }

  private tick(): void {
    const { room } = this;
    if (!room) return;
    const now = Date.now();
    const dt = Math.min(1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    room.tick(dt);
    this.dirty = room.takeChanged() || this.dirty;
    this.sinceSave += dt;
    if (this.sinceSave > (this.dirty ? SAVE_SOON : SAVE_ANYWAY)) this.save();
    this.wind();
  }

  private save(): void {
    this.sinceSave = 0;
    this.dirty = false;
    if (this.room) this.ctx.storage.kv.put('farm', JSON.stringify(this.room.store()));
  }
}
