export function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}

/** Writes only on change, so screen readers are not told the same thing every frame. */
export function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

type Child = Node | string | null | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c): c is Node | string => c !== null && c !== false));
  return node;
}

export function button(label: string, onClick: () => void, options: { disabled?: boolean; className?: string } = {}): HTMLButtonElement {
  const node = h('button', options.className ?? '', label);
  node.type = 'button';
  node.disabled = options.disabled ?? false;
  node.addEventListener('click', onClick);
  return node;
}

/**
 * Keeps `box` from taking the end of a press that began before it was there, such as on the big
 * button that opened it and is now underneath. Call what it returns as the box appears.
 */
export function ignoreOldPress(box: HTMLElement): () => void {
  let pressed = false;
  box.addEventListener('pointerdown', () => void (pressed = true), { capture: true });
  box.addEventListener('click', (e) => {
    // Clicks from the keyboard have no press.
    if (pressed || e.detail === 0) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, { capture: true });
  return () => void (pressed = false);
}

/** A copy of a sprite that CSS scales up, crisp. Sprites are shared, so they cannot go in the page themselves. */
export function picture(image: HTMLCanvasElement, className = 'pic'): HTMLCanvasElement {
  const canvas = h('canvas', className);
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}
