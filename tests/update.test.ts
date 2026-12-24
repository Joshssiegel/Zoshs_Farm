import { describe, expect, it } from 'vitest';
import { canReloadForUpdate } from '../src/logic/update';

describe('canReloadForUpdate', () => {
  it('reloads an untouched page at once', () => {
    expect(canReloadForUpdate(false, false, false)).toBe(true);
  });

  it('waits for the background once the player has touched it', () => {
    expect(canReloadForUpdate(false, false, true)).toBe(false);
    expect(canReloadForUpdate(false, true, true)).toBe(true);
  });

  it('never reloads in the middle of something', () => {
    expect(canReloadForUpdate(true, true, true)).toBe(false);
    expect(canReloadForUpdate(true, false, false)).toBe(false);
  });
});
