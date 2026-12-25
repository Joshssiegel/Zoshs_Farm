import type { PlayerId } from '../world/state';
import type { Remark } from './wire';

/**
 * Which of the things friends said still need pointing out. A remark is dealt with once it has
 * been on this screen, or once the history has been opened. `read` is the time of the last one up
 * to which all are, and is what gets remembered between visits.
 */
export function createUnread(read = 0) {
  const seen = new Set<number>();
  const missed = (remarks: readonly Remark[], me: PlayerId) => remarks.filter((r) => r.from !== me && r.at > read && !seen.has(r.at));
  return {
    get read() {
      return read;
    },
    missed,
    /** It was on the screen as it was said. */
    saw(at: number): void {
      seen.add(at);
    },
    /** Everything has been looked at. */
    catchUp(remarks: readonly Remark[]): void {
      read = Math.max(read, remarks.at(-1)?.at ?? 0);
      seen.clear();
    },
  };
}

export type Unread = ReturnType<typeof createUnread>;
