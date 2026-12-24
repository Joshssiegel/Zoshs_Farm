import { describe, expect, it } from 'vitest';
import { MECHANICS } from '../src/logic/mechanics';
import { BELLS_TO_LAND } from '../src/logic/mechanics/rhythm';
import { HITS_TO_LAND, MISSES_TO_LOSE } from '../src/logic/mechanics/timing';

describe('what the screen needs to show a mini-game', () => {
  it('keeps the timing zone centre in the state', () => {
    expect(MECHANICS.timing.create(1).center).toBe(0.5);
  });

  it('names the targets the player is counting towards', () => {
    expect([HITS_TO_LAND, MISSES_TO_LOSE, BELLS_TO_LAND]).toEqual([3, 3, 5]);
  });
});
