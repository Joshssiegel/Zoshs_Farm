import { isObject, type KeyValueStore } from './save';

/** A shared farm this device can go to, and the key that says who it is there. */
export interface Membership {
  code: string;
  key: string;
  /** Whose farm it is. */
  farm: string;
  /** The time of the last thing said there that this device has shown. */
  read?: number;
}

export const FARMS_KEY = 'zoshsFarm.farms';
const CODE = /^[a-hj-kmnp-z2-9]{12}$/;

/** Reads a code however it was typed or pasted: with dashes, in capitals, or as a whole link. */
export function readCode(text: string): { code: string; key: string | null } | null {
  const [code = '', key] = text.trim().replace(/^.*#farm=/, '').toLowerCase().split('.');
  const plain = code.replace(/[\s-]/g, '');
  return CODE.test(plain) ? { code: plain, key: key && /^[a-z0-9]{24}$/.test(key) ? key : null } : null;
}

export function showCode(code: string): string {
  return code.replace(/(.{4})(?=.)/g, '$1-');
}

/** A link to a farm. With the key it lets someone in as you, so that one is only for your own devices. */
export function linkTo(base: string, code: string, key: string | null = null): string {
  return `${base.replace(/[#?].*$/, '')}#farm=${showCode(code)}${key ? `.${key}` : ''}`;
}

export function createFarmList(store: KeyValueStore) {
  const read = (): Membership[] => {
    try {
      const raw: unknown = JSON.parse(store.getItem(FARMS_KEY) ?? '[]');
      return Array.isArray(raw) ? raw.filter((m): m is Membership => isObject(m) && typeof m.code === 'string' && CODE.test(m.code) && typeof m.key === 'string' && typeof m.farm === 'string') : [];
    } catch {
      return [];
    }
  };
  const write = (list: Membership[]) => {
    try {
      store.setItem(FARMS_KEY, JSON.stringify(list));
    } catch {
      // It still works until the page is closed.
    }
  };
  return {
    /** The last one visited comes first. */
    all: read,
    find: (code: string) => read().find((m) => m.code === code) ?? null,
    add: (m: Membership) => write([m, ...read().filter((other) => other.code !== m.code)]),
    forget: (code: string) => write(read().filter((m) => m.code !== code)),
  };
}

export type FarmList = ReturnType<typeof createFarmList>;
