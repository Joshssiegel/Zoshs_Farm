import { describe, expect, it } from 'vitest';
import { layTags, type Rect, type Tagged } from '../src/ui/tagLayout';

const PHONE: Rect = { x: 4, y: 4, w: 312, h: 558 };
const BUTTONS: Rect[] = [{ x: 8, y: 8, w: 160, h: 72 }, { x: 180, y: 8, w: 132, h: 44 }];
const person = (id: string, x: number, y: number, speech: [number, number] | null = [134, 116], name: number | null = 40): Tagged => ({
  id, x, head: y - 55, feet: y + 3, name: name === null ? null : { w: name, h: 16 }, speech: speech && { w: speech[0], h: speech[1] },
});
const cover = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const boxes = (l: ReturnType<typeof layTags>) => [...l.names.values(), ...l.bubbles.values()];
const clash = (l: ReturnType<typeof layTags>, taken: Rect[] = []) => {
  const all = [...boxes(l), ...taken];
  return all.some((a, i) => all.some((b, j) => j < i && !(taken.includes(a) && taken.includes(b)) && cover(a, b)));
};

describe('names and speech bubbles', () => {
  it('sit right over whoever is speaking when there is room', () => {
    const { names, bubbles } = layTags([person('p2', 160, 300, [80, 31])], PHONE, BUTTONS);
    expect(names.get('p2')).toEqual({ x: 140, y: 229, w: 40, h: 16 });
    expect(bubbles.get('p2')).toEqual({ x: 120, y: 193, w: 80, h: 31, tail: 40 });
  });

  it('go side by side over two people on one bench, even with long messages on a small phone', () => {
    for (const friend of [136, 184]) {
      const l = layTags([person('p1', 160, 300, [134, 116], null), person('p2', friend, 300)], PHONE, BUTTONS);
      expect(clash(l, BUTTONS)).toBe(false);
      const [mine, theirs] = [l.bubbles.get('p1')!, l.bubbles.get('p2')!];
      expect(mine.x < theirs.x).toBe(friend > 160);
      for (const b of [mine, theirs]) {
        expect(b.tail).toBeGreaterThanOrEqual(8);
        expect(b.tail).toBeLessThanOrEqual(b.w - 8);
      }
    }
  });

  it('stack when people stand too close, with the latest remark at the bottom', () => {
    const l = layTags([person('p2', 162, 300, [134, 40]), person('p1', 160, 300, [134, 40], null)], PHONE, BUTTONS);
    expect(clash(l)).toBe(false);
    expect(l.bubbles.get('p1')!.y).toBeLessThan(l.bubbles.get('p2')!.y);
    expect(l.bubbles.get('p1')!.tail).toBeNull();
  });

  it('do not flicker while people stand right where a stack would come apart', () => {
    const at = (gap: number) => [person('p2', 160 + gap, 300, [80, 31]), person('p1', 160, 300, [80, 31], null)];
    const stacked = layTags(at(18), PHONE, []);
    expect(stacked.bubbles.get('p1')!.tail).toBeNull();
    expect(layTags(at(21), PHONE, []).bubbles.get('p1')!.tail).not.toBeNull();
    expect(layTags(at(21), PHONE, [], stacked).bubbles.get('p1')!.tail).toBeNull();
    expect(layTags(at(26), PHONE, [], stacked).bubbles.get('p1')!.tail).not.toBeNull();
  });

  it('go under the feet of someone at the top of the screen', () => {
    const l = layTags([person('p1', 100, 130, [134, 82], null)], PHONE, BUTTONS);
    expect(l.bubbles.get('p1')!.y).toBeGreaterThan(130);
    expect(clash(l, BUTTONS)).toBe(false);
  });

  it('stay on the screen at its edges, and follow someone who walks off it', () => {
    for (const x of [10, 310]) {
      const b = layTags([person('p2', x, 300)], PHONE, BUTTONS).bubbles.get('p2')!;
      expect(b.x).toBeGreaterThanOrEqual(2);
      expect(b.x + b.w).toBeLessThanOrEqual(318);
    }
    expect(layTags([person('p2', 500, 300)], PHONE, BUTTONS).bubbles.get('p2')!.x).toBeGreaterThan(320);
  });

  it('never cover each other, wherever people are', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let before: ReturnType<typeof layTags> | undefined;
    for (let round = 0; round < 3000; round++) {
      const count = 2 + Math.floor(random() * 4);
      const people = Array.from({ length: count }, (_, i) =>
        person(`p${i}`, Math.round(random() * 320), Math.round(60 + random() * 500), random() < 0.8 ? [34 + Math.floor(random() * 100), 31 + 17 * Math.floor(random() * 6)] : null, i === 0 ? null : 20 + Math.floor(random() * 70)));
      const l = layTags(people, PHONE, BUTTONS, before);
      before = l;
      const speech = [...l.bubbles.values()];
      expect(l.bubbles.size).toBe(people.filter((p) => p.speech).length);
      expect(clash(l), JSON.stringify(people)).toBe(false);
      expect(speech.some((b) => BUTTONS.some((t) => cover(b, t))), JSON.stringify(people)).toBe(false);
    }
  });
});
