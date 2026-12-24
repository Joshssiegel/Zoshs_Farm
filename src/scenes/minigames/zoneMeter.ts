import type { Paint } from '../pixels';

/** The track with a green zone and the red marker, shared by the timing and bar games. */
export function drawZoneMeter(b: Paint, { pos, center, zone }: { pos: number; center: number; zone: number }): void {
  b(8, 134, 74, 9, '#fbe8c6');
  b(10, 136, 70, 5, '#6b4226');
  b(10 + center * 70 - zone * 35, 136, Math.round(zone * 70), 5, '#7cb342');
  b(9 + pos * 70, 134, 2, 9, '#e5484d');
}
