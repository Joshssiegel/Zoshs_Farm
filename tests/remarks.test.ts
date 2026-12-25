import { describe, expect, it } from 'vitest';
import { createUnread } from '../src/session/remarks';

const said = [{ from: 'p1', name: 'Josh', text: 'a', at: 10 }, { from: 'p2', name: 'Sam', text: 'b', at: 20 }, { from: 'p2', name: 'Sam', text: 'c', at: 30 }];
const texts = (unread: ReturnType<typeof createUnread>) => unread.missed(said, 'p1').map((r) => r.text);

describe('missed remarks', () => {
  it('are the ones from others that were not on screen', () => {
    const unread = createUnread();
    expect(texts(unread)).toEqual(['b', 'c']);
    unread.saw(30);
    expect(texts(unread)).toEqual(['b']);
    expect(unread.read).toBe(0);
  });

  it('are settled by catching up, which is remembered', () => {
    const unread = createUnread(20);
    expect(texts(unread)).toEqual(['c']);
    unread.catchUp(said);
    expect(texts(unread)).toEqual([]);
    expect(createUnread(unread.read).missed(said, 'p1')).toEqual([]);
  });
});
