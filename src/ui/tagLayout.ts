/** Where names and speech bubbles go, so that they never cover each other. In CSS pixels. */

export interface Size {
  w: number;
  h: number;
}

export interface Rect extends Size {
  x: number;
  y: number;
}

export interface Tagged {
  id: string;
  /** Their middle, just above their head, and under their feet. */
  x: number;
  head: number;
  feet: number;
  name: Size | null;
  speech: Size | null;
}

export interface Bubble extends Rect {
  /** How far along its bottom edge the speaker is, if it sits right over them. */
  tail: number | null;
}

export interface TagLayout {
  names: Map<string, Rect>;
  bubbles: Map<string, Bubble>;
}

/** Room between any two things, across and down. */
const ACROSS = 4;
const DOWN = 5;
/** At least this much of a bubble stays on either side of its speaker. */
const OVER = 8;
/** Extra room a stacked bubble waits for before it comes back down, so it does not flicker. */
const SETTLE = 4;

const clamp = (at: number, low: number, high: number) => Math.max(low, Math.min(high, at));
const level = (a: Rect, b: Rect) => a.y < b.y + b.h + DOWN && b.y < a.y + a.h + DOWN;
const touching = (a: Rect, b: Rect) => level(a, b) && a.x < b.x + b.w + ACROSS && b.x < a.x + a.w + ACROSS;

/** Centred on the person, kept on the screen, and never letting go of them: someone walking off takes it along. */
function reach(x: number, w: number, bounds: Rect): { low: number; high: number; best: number } {
  const over = Math.min(OVER, w / 2);
  const [first, last] = [x - w + over, x - over];
  const low = clamp(bounds.x, first, last);
  const high = Math.max(low, clamp(bounds.x + bounds.w - w, first, last));
  return { low, high, best: clamp(x - w / 2, low, high) };
}

interface Over extends Rect {
  id: string;
  /** The speaker's middle. */
  at: number;
  low: number;
  high: number;
  best: number;
}

/** Slides bubbles that sit right over their speakers apart, in the order the speakers stand. Null if they do not all fit. */
function sideBySide(row: readonly Over[], fixed: readonly Rect[], gap: number): number[] | null {
  const low = row.map((b) => b.low);
  const high = row.map((b) => b.high);
  row.forEach((b, i) => {
    for (const f of fixed) {
      if (!level(b, f)) continue;
      if (f.x + f.w / 2 > b.at) high[i] = Math.min(high[i]!, f.x - gap - b.w);
      else low[i] = Math.max(low[i]!, f.x + f.w + gap);
    }
  });
  // The furthest left and right each can go with room for the rest.
  for (let i = 0; i < row.length; i++) for (let j = 0; j < i; j++) if (level(row[i]!, row[j]!)) low[i] = Math.max(low[i]!, low[j]! + row[j]!.w + gap);
  for (let i = row.length - 1; i >= 0; i--) for (let j = i + 1; j < row.length; j++) if (level(row[i]!, row[j]!)) high[i] = Math.min(high[i]!, high[j]! - row[i]!.w - gap);
  if (row.some((_, i) => low[i]! > high[i]!)) return null;
  // Settled from the left and from the right. Half way between is fair to both sides, and fits because each of those does.
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < row.length; i++) {
    let from = low[i]!;
    for (let j = 0; j < i; j++) if (level(row[i]!, row[j]!)) from = Math.max(from, left[j]! + row[j]!.w + gap);
    left[i] = clamp(row[i]!.best, from, high[i]!);
  }
  for (let i = row.length - 1; i >= 0; i--) {
    let to = high[i]!;
    for (let j = i + 1; j < row.length; j++) if (level(row[i]!, row[j]!)) to = Math.min(to, right[j]! - row[i]!.w - gap);
    right[i] = clamp(row[i]!.best, low[i]!, to);
  }
  return row.map((_, i) => Math.round((left[i]! + right[i]!) / 2));
}

/**
 * `people` come with whoever spoke last first: they get the place right over their head, and older
 * remarks make way upwards. `taken` is what else is on the screen, such as buttons, and `before` is
 * the last layout.
 */
export function layTags(people: readonly Tagged[], bounds: Rect, taken: readonly Rect[], before?: TagLayout): TagLayout {
  const names = new Map<string, Rect>();
  for (const { id, x, head, name } of [...people].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (!name) continue;
    const box = { ...name, x: Math.round(reach(x, name.w, bounds).best), y: Math.round(head - name.h) };
    lift(box, [...names.values()]);
    names.set(id, box);
  }

  const bubbles = new Map<string, Bubble>();
  let row: Over[] = [];
  const stacked: Over[] = [];
  const feet = new Map(people.map((p) => [p.id, p.feet]));
  for (const { id, x, head, speech } of people) {
    if (!speech) continue;
    // Whatever its place, this much of it is over the speaker, so it goes above any name that is in the way of that.
    const core = { x: x - OVER, y: Math.round((names.get(id)?.y ?? head) - DOWN - speech.h), w: 2 * OVER, h: speech.h };
    lift(core, [...names.values()]);
    const over: Over = { ...speech, id, at: x, x: 0, y: core.y, ...reach(x, speech.w, bounds) };
    const next = [...row, over].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    const settling = before?.bubbles.get(id)?.tail === null;
    if (over.y >= bounds.y && sideBySide(next, [...names.values(), ...taken], ACROSS + (settling ? SETTLE : 0))) row = next;
    else stacked.push(over);
  }
  const across = sideBySide(row, [...names.values(), ...taken], ACROSS) ?? [];
  row.forEach((b, i) => bubbles.set(b.id, { x: across[i]!, y: b.y, w: b.w, h: b.h, tail: Math.round(b.at - across[i]!) }));
  for (const { id, y, w, h, best } of stacked) {
    const box: Bubble = { x: Math.round(best), y, w, h, tail: null };
    const others = [...names.values(), ...bubbles.values(), ...taken];
    lift(box, others);
    // No room up there, so under their feet instead.
    if (box.y < bounds.y) lower(box, Math.round(feet.get(id)! + DOWN), others);
    bubbles.set(id, box);
  }
  return { names, bubbles };
}

/** Moves a box up until nothing is in its way. */
function lift(box: Rect, others: readonly Rect[]): void {
  for (;;) {
    const hits = others.filter((o) => touching(box, o));
    if (hits.length === 0) return;
    box.y = Math.floor(Math.min(...hits.map((o) => o.y))) - DOWN - box.h;
  }
}

function lower(box: Rect, from: number, others: readonly Rect[]): void {
  box.y = from;
  for (;;) {
    const hits = others.filter((o) => touching(box, o));
    if (hits.length === 0) return;
    box.y = Math.ceil(Math.max(...hits.map((o) => o.y + o.h))) + DOWN;
  }
}
