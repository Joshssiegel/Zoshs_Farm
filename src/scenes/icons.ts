import { canvasPaint, type Paint } from './pixels';

/** The HUD button icons, drawn on a 10x10 pixel grid. */
export const ICON_SIZE = 10;

export type IconId = 'fish' | 'sound' | 'muted' | 'book' | 'map' | 'leave' | 'hammer' | 'friends' | 'chat';

const INK = '#fff';

const speaker = (b: Paint) => {
  b(0, 3, 2, 4, INK);
  b(2, 2, 1, 6, INK);
  b(3, 1, 1, 8, INK);
};

const ICONS: Record<IconId, (b: Paint) => void> = {
  fish(b) {
    b(2, 3, 4, 5, INK);
    b(1, 4, 6, 3, INK);
    b(7, 4, 1, 3, INK);
    b(8, 3, 1, 5, INK);
    b(9, 2, 1, 7, INK);
    b(2, 4, 1, 1, '#24603d');
  },
  sound(b) {
    speaker(b);
    b(5, 3, 1, 4, INK);
    b(7, 2, 1, 6, INK);
  },
  muted(b) {
    speaker(b);
    for (let i = 0; i < 4; i++) {
      b(6 + i, 3 + i, 1, 1, INK);
      b(9 - i, 3 + i, 1, 1, INK);
    }
  },
  book(b) {
    b(0, 1, 4, 7, INK);
    b(6, 1, 4, 7, INK);
    b(4, 2, 2, 7, INK);
    for (const y of [3, 5]) {
      b(1, y, 2, 1, '#24603d');
      b(7, y, 2, 1, '#24603d');
    }
  },
  map(b) {
    b(0, 1, 3, 8, INK);
    b(3, 0, 1, 8, '#a9d8b8');
    b(4, 1, 3, 8, INK);
    b(7, 0, 3, 8, '#d8efe0');
    b(5, 3, 2, 2, '#e5484d');
    b(1, 5, 1, 1, '#24603d');
    b(3, 6, 1, 1, '#24603d');
  },
  leave(b) {
    for (let i = 0; i < 5; i++) b(4 - i, i, 2 + i * 2, 1, INK);
    b(1, 5, 8, 5, INK);
    b(4, 6, 2, 4, '#24603d');
  },
  friends(b) {
    // One in front of the other.
    b(6, 0, 3, 3, '#a9d8b8');
    b(6, 4, 4, 5, '#a9d8b8');
    b(1, 1, 4, 3, INK);
    b(0, 5, 6, 5, INK);
  },
  chat(b) {
    b(1, 1, 8, 5, INK);
    b(0, 2, 10, 3, INK);
    b(2, 6, 3, 1, INK);
    b(2, 7, 1, 1, INK);
    for (const x of [2, 5, 7]) b(x, 3, 1, 1, '#24603d');
  },
  hammer(b) {
    b(1, 1, 7, 3, INK);
    b(8, 2, 1, 1, INK);
    b(4, 4, 2, 6, '#f0cf9c');
  },
};

/** Puts an icon on a button, redrawing only when it changes, and names the button. */
export function setIcon(button: HTMLButtonElement, icon: IconId, label: string): void {
  let canvas = button.querySelector('canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = ICON_SIZE;
    canvas.setAttribute('aria-hidden', 'true');
    button.replaceChildren(canvas);
  }
  button.setAttribute('aria-label', label);
  button.title = label;
  if (canvas.dataset.icon === icon) return;
  canvas.dataset.icon = icon;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE);
  ICONS[icon](canvasPaint(ctx));
}
