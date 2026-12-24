/**
 * Whether the page may reload now to pick up a new version: never in the middle of something (a
 * mini-game, a menu), and only when the player will not see it happen (not touched since it loaded,
 * or in the background). The world is saved on its way to the background.
 */
export function canReloadForUpdate(busy: boolean, hidden: boolean, touched: boolean): boolean {
  return !busy && (hidden || !touched);
}
