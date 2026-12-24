import { GRID_HEIGHT, GRID_WIDTH } from './scenery';

/**
 * Sizes the stage to the largest 9:16 box that fits `area` with a whole number of device pixels
 * per grid pixel. The canvas and the DOM overlays both fill the stage, so they cannot drift apart.
 */
export function fitStage(area: HTMLElement, stage: HTMLElement): void {
  const fit = () => {
    const ratio = window.devicePixelRatio || 1;
    const scale = Math.min((area.clientWidth * ratio) / GRID_WIDTH, (area.clientHeight * ratio) / GRID_HEIGHT);
    // Whole steps look crisp; below two, shrinking to fit matters more.
    const step = scale >= 2 ? Math.floor(scale + 1e-6) : scale;
    const unit = step / ratio;
    stage.style.width = `${GRID_WIDTH * unit}px`;
    stage.style.height = `${GRID_HEIGHT * unit}px`;
    stage.style.setProperty('--unit', `${unit}px`);
  };
  new ResizeObserver(fit).observe(area);
  window.addEventListener('resize', fit);
  fit();
}
