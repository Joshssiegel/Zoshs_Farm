export const MAX_EASE = 5;

/** Each level past the first makes things a little easier, up to five steps. */
export function ease(level: number): number {
  return Math.min(level - 1, MAX_EASE);
}

/** The timing game's green zone. */
export function zoneWidth(level: number): number {
  return 0.26 + ease(level) * 0.015;
}
