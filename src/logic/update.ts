import { canOpenCollection } from './collection';
import type { Fishing } from './fishing';

/**
 * Whether the page may reload now to pick up a new version: only between rounds, and only when the
 * player will not see it happen (not touched since it loaded, or in the background).
 */
export function canReloadForUpdate(phase: Fishing['phase'], hidden: boolean, touched: boolean): boolean {
  return canOpenCollection(phase) && (hidden || !touched);
}
