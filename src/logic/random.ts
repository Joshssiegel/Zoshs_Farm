/** The next number in [0, 1) of a seeded sequence (mulberry32), which keeps any state that holds the seed replayable. */
export function nextRandom(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let x = Math.imul(next ^ (next >>> 15), next | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return { value: ((x ^ (x >>> 14)) >>> 0) / 2 ** 32, seed: next };
}

/** Draws from a seed kept in `holder`, moving it on. */
export function roll(holder: { seed: number }): number {
  const { value, seed } = nextRandom(holder.seed);
  holder.seed = seed;
  return value;
}

/** A fixed pseudo-random number in [0, 1) for a grid position. */
export function hash2(x: number, y: number, salt = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(salt | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}
