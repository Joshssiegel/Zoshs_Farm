/** Each level past the first makes things a little easier, up to five steps. */
export function ease(level: number): number {
  return Math.min(level - 1, 5);
}

export function zoneWidth(level: number): number {
  return 0.26 + ease(level) * 0.015;
}
