import { describe, expect, it } from 'vitest';
import { canReloadForUpdate } from '../src/logic/update';

describe('canReloadForUpdate', () => {
  it('reloads an untouched page at once', () => {
    expect(canReloadForUpdate('idle', false, false)).toBe(true);
  });

  it('waits for the background once the player has touched it', () => {
    expect(canReloadForUpdate('idle', false, true)).toBe(false);
    expect(canReloadForUpdate('idle', true, true)).toBe(true);
    expect(canReloadForUpdate('escaped', true, true)).toBe(true);
  });

  it.each(['casting', 'waiting', 'bite', 'minigame', 'caught'] as const)('never reloads during %s', (phase) => {
    expect(canReloadForUpdate(phase, true, true)).toBe(false);
    expect(canReloadForUpdate(phase, false, false)).toBe(false);
  });
});
