import { describe, expect, it } from 'vitest';
import { MECHANICS } from '../src/logic/mechanics';

describe('level eases the timing game', () => {
  it.each([
    [1, 0.26],
    [2, 0.275],
    [6, 0.335],
    [20, 0.335],
  ])('at level %i the zone is %f wide', (level, zone) => {
    expect(MECHANICS.timing.create(level, () => 0).zone).toBeCloseTo(zone, 9);
  });
});
