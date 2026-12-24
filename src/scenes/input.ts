export interface Input {
  /** Whether a finger, the mouse button or Space is down on the game. */
  holding(): boolean;
}

/** Turns touch, mouse and Space into presses and a held flag. Buttons and the card are left alone. */
export function bindInput(surface: HTMLElement, onPress: () => void): Input {
  const pointers = new Set<number>();
  let space = false;
  const release = () => {
    pointers.clear();
    space = false;
  };
  const isControl = (target: EventTarget | null) =>
    target instanceof Element && target.closest('button, #card') !== null;

  surface.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || isControl(e.target)) return;
    e.preventDefault();
    pointers.add(e.pointerId);
    onPress();
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(type, (e) => pointers.delete(e.pointerId));
  }
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release();
  });
  window.addEventListener('keydown', (e) => {
    // A focused button keeps Space for itself, and an open dialog keeps it from the pond.
    if (e.code !== 'Space' || e.target instanceof HTMLButtonElement || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    if (e.repeat) return;
    space = true;
    onPress();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') space = false;
  });

  // No menus, selection, zoom or scrolling on the game.
  for (const type of ['contextmenu', 'selectstart', 'dblclick', 'gesturestart', 'touchmove']) {
    surface.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  }
  // After a tap or click, hand Space back to the game.
  surface.addEventListener('click', (e) => {
    if (e.detail > 0 && e.target instanceof HTMLButtonElement) e.target.blur();
  });

  return { holding: () => space || pointers.size > 0 };
}
