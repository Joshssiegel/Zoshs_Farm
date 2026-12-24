import { describe, expect, it } from 'vitest';
import { MECHANICS } from '../src/logic/mechanics';

describe('level eases difficulty', () => {
  it.each([
    [1, 0.26, 0.7],
    [2, 0.275, 0.67],
    [6, 0.335, 0.55],
    [20, 0.335, 0.55],
  ])('at level %i the zone is %f wide and the bar zone moves at %f', (level, zone, speed) => {
    expect(MECHANICS.timing.create(level).zone).toBeCloseTo(zone, 9);
    expect(MECHANICS.bar.create(level).zone).toBeCloseTo(zone, 9);
    expect(MECHANICS.bar.create(level).speed).toBeCloseTo(speed, 9);
  });
});
