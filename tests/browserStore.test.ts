import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserStore } from '../src/state/browserStore';
import { defaultSave, loadSave, writeSave } from '../src/state/save';

describe('browserStore', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('survives a localStorage that throws', () => {
    const fail = () => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(loadSave(browserStore)).toEqual(defaultSave());
    expect(writeSave(browserStore, defaultSave())).toBe(false);
  });
});
