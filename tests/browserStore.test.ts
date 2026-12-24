import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserStore } from '../src/state/browserStore';
import { defaultSave } from '../src/state/save';
import { createSaveSlot } from '../src/state/saveSlot';

describe('browserStore', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('leaves the game playable when localStorage throws', () => {
    const fail = () => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    const slot = createSaveSlot(browserStore, 'a');
    expect(slot.claim()).toEqual(defaultSave());
    expect(slot.owned()).toBe(true);
    expect(slot.write(defaultSave())).toBe(false);
  });
});
