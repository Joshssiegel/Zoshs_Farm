import { canvasPaint, type Paint } from './pixels';

/** The HUD button icons, drawn on a 10x10 pixel grid. */
export const ICON_SIZE = 10;

export type IconId = 'fish' | 'sound' | 'muted' | 'sun' | 'moon';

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
  sun(b) {
    b(3, 3, 4, 4, '#ffe066');
    for (const [x, y] of [[4, 0], [5, 0], [4, 9], [5, 9], [0, 4], [0, 5], [9, 4], [9, 5], [1, 1], [8, 1], [1, 8], [8, 8]] as const) b(x, y, 1, 1, '#ffe066');
  },
  moon(b) {
    for (const [x, y, w] of [[3, 0, 3], [2, 1, 3], [1, 2, 3], [1, 3, 3], [1, 4, 3], [1, 5, 4], [1, 6, 5], [2, 7, 7], [3, 8, 5]] as const) b(x, y, w, 1, '#fdf0c2');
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
