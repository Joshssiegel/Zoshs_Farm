/** Fills a block of grid pixels. All art is made of these, so it can go to any canvas. */
export type Paint = (x: number, y: number, w: number, h: number, color: string) => void;

export function canvasPaint(ctx: CanvasRenderingContext2D): Paint {
  return (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
}

/** A one-pixel line, stepped so it stays solid at any angle. */
export function line(paint: Paint, x0: number, y0: number, x1: number, y1: number, color: string, size = 1): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= steps; i++) {
    paint(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, size, size, color);
  }
}
