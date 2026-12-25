import { describe, expect, it } from 'vitest';
import type { FoeId } from '../src/logic/quests';
import { FOES } from '../src/world/foes';
import { CHEER_WALK, cheerAt, wayOut } from '../src/scenes/cheers';

const KINDS = Object.keys(FOES) as FoeId[];
const RIGHT = { x: 1, y: 0 };
/** Every sixtieth of a second until it has gone. */
const film = (kind: FoeId, still = false) => {
  const looks = [];
  for (let t = 0; t < 10; t += 1 / 60) {
    const look = cheerAt(kind, RIGHT, t, still);
    if (!look) return { looks, seconds: t };
    looks.push(look);
  }
  throw new Error('never leaves');
};

describe('a grump that has cheered up', () => {
  it.each(KINDS)('hops twice, waddles off with hearts and fades: %s', (kind) => {
    const { looks, seconds } = film(kind);
    expect(seconds).toBeGreaterThan(1.8);
    expect(seconds).toBeLessThan(kind === 'bigGrump' ? 3.5 : 2.2);
    const landings = looks.filter((l, i) => i > 0 && l.up === 0 && looks[i - 1]!.up > 0);
    expect(landings).toHaveLength(2);
    expect(looks.at(-1)!.dx).toBeGreaterThan(CHEER_WALK * 0.9);
    expect(looks.at(-1)!.alpha).toBeLessThan(0.1);
    expect(looks.at(-1)!.hearts).toBeGreaterThan(5);
    // Nothing moves off, or fades, before the hops are over.
    expect(looks.find((l) => l.dx > 0)!.up).toBe(0);
    expect(looks[0]!.alpha).toBe(1);
  });

  it('stays put for people who want less motion', () => {
    const { looks } = film('bigGrump', true);
    expect(looks.every((l) => l.dx === 0 && l.up === 0 && l.lean === 0)).toBe(true);
  });

  it('leaves away from whoever bopped it, unless something is in the way', () => {
    expect(wayOut(100, 100, 80, () => true)).toEqual({ x: 1, y: 0 });
    expect(wayOut(100, 100, 120, () => true)).toEqual({ x: -1, y: 0 });
    expect(wayOut(100, 100, 80, (x) => x <= 110)).toEqual({ x: 0, y: 1 });
    expect(wayOut(100, 100, 80, (x, y) => x < 110 && y === 100)).toEqual({ x: -1, y: 0 });
    expect(wayOut(100, 100, 80, () => false)).toBeNull();
  });
});
