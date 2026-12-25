import { GRID_HEIGHT, GRID_WIDTH } from './scenery';

/** `world` fills the screen; `close` is the 9:16 close-up the mini-games are drawn for. */
export type View = 'world' | 'close';

/** Grid pixels across the short side of the screen in the world view, roughly. A phone on its side stays close up. */
const shortSide = (wide: boolean, cssHeight: number) => (!wide ? 190 : cssHeight < 500 ? 200 : 290);

/**
 * Sizes the stage with a whole number of device pixels per grid pixel. The canvas and the DOM
 * overlays both fill the stage, so they cannot drift apart. `resized` hears the grid size.
 */
export function createLayout(area: HTMLElement, stage: HTMLElement, resized: (width: number, height: number) => void) {
  let view: View = 'world';
  let shown = '';
  /** CSS pixels per grid pixel. */
  let unit = 1;
  const fit = () => {
    const ratio = window.devicePixelRatio || 1;
    const across = area.clientWidth * ratio;
    const down = area.clientHeight * ratio;
    if (across === 0 || down === 0) return;
    let width = GRID_WIDTH;
    let height = GRID_HEIGHT;
    let step: number;
    if (view === 'close') {
      const scale = Math.min(across / GRID_WIDTH, down / GRID_HEIGHT);
      // Whole steps look crisp; below two, shrinking to fit matters more.
      step = scale >= 2 ? Math.floor(scale + 1e-6) : scale;
    } else {
      step = Math.max(1, Math.round(Math.min(across, down) / shortSide(across > down, area.clientHeight)));
      // Even sizes only: Phaser centres its camera, and half a pixel would leave a gap at the edge.
      width = Math.ceil(across / step / 2) * 2;
      height = Math.ceil(down / step / 2) * 2;
    }
    unit = step / ratio;
    stage.style.width = `${width * unit}px`;
    stage.style.height = `${height * unit}px`;
    stage.style.setProperty('--unit', `${unit}px`);
    const size = `${width}x${height}`;
    if (size === shown) return;
    shown = size;
    resized(width, height);
  };
  new ResizeObserver(fit).observe(area);
  window.addEventListener('resize', fit);
  return {
    fit,
    show(next: View) {
      view = next;
      document.body.dataset.view = next;
      fit();
    },
    /** Where a grid pixel is on the screen, from the corner of the stage, in CSS pixels. */
    toScreen: (x: number, y: number) => ({ x: x * unit, y: y * unit }),
    /** The grid pixel under a point on the screen. */
    toGrid(clientX: number, clientY: number) {
      const box = stage.getBoundingClientRect();
      return { x: (clientX - box.left) / unit, y: (clientY - box.top) / unit };
    },
  };
}

export type Layout = ReturnType<typeof createLayout>;
