/** The time of day. Clocks are in game minutes since midnight before the first morning. */
export const DAY_MINUTES = 24 * 60;
/** One real second is two game minutes, so a day lasts 12 real minutes. */
export const MINUTES_PER_SECOND = 2;

export const MORNING = 6 * 60;
export const EVENING = 20 * 60;

export function minuteOfDay(clock: number): number {
  return clock % DAY_MINUTES;
}

export function dayNumber(clock: number): number {
  return 1 + Math.floor(clock / DAY_MINUTES);
}

export function isNight(clock: number): boolean {
  const m = minuteOfDay(clock);
  return m < MORNING || m >= EVENING;
}

/** How dark it is, from 0 to 1, fading over dusk and dawn. */
export function darkness(clock: number): number {
  const m = minuteOfDay(clock);
  const ramp = (from: number, to: number) => Math.min(1, Math.max(0, (m - from) / (to - from)));
  return m < 12 * 60 ? 1 - ramp(5 * 60, 7 * 60) : ramp(18.5 * 60, 21 * 60);
}

/** The next time after `clock` that the day reaches `minute`. */
export function nextTime(clock: number, minute: number): number {
  const today = clock - minuteOfDay(clock) + minute;
  return today > clock ? today : today + DAY_MINUTES;
}

export function clockText(clock: number): string {
  const m = minuteOfDay(clock);
  const hours = Math.floor(m / 60);
  // Ten-minute steps, so the text does not flicker.
  const minutes = Math.floor((m % 60) / 10) * 10;
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')}${hours < 12 ? 'am' : 'pm'}`;
}
