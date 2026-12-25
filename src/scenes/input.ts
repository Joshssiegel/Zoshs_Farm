export interface Input {
  /** Whether a finger, the mouse button or Space is down on the game. */
  holding(): boolean;
}

/** Things on top of the game that take their own taps. */
const isControl = (target: EventTarget | null) => target instanceof Element && target.closest('button, input, dialog, .box, #title, #away') !== null;
const isTyping = (target: EventTarget | null) => target instanceof HTMLInputElement;
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

/** No menus, selection, zoom or scrolling on the game, and Space goes back to it after a click. */
export function quietSurface(surface: HTMLElement): void {
  for (const type of ['contextmenu', 'selectstart', 'dblclick', 'gesturestart', 'touchmove']) {
    surface.addEventListener(type, (e) => {
      if (!(e.target instanceof Element && e.target.closest('input, .scrolls'))) e.preventDefault();
    }, { passive: false });
  }
  surface.addEventListener('click', (e) => {
    if (e.detail > 0 && e.target instanceof HTMLButtonElement) e.target.blur();
  });
}

/** For the close-up mini-games: touch, mouse and Space become presses and a held flag. */
export function bindPresses(surface: HTMLElement, active: () => boolean, onPress: () => void): Input {
  const pointers = new Set<number>();
  let space = false;
  const release = () => {
    pointers.clear();
    space = false;
  };
  surface.addEventListener('pointerdown', (e) => {
    // The message box is part of the picture, so a thumb resting there still counts.
    const onMessage = e.target instanceof Element && e.target.closest('#msg') !== null;
    if (!active() || e.button !== 0 || (isControl(e.target) && !onMessage)) return;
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
    // A focused button keeps Space for itself, and an open dialog keeps it from the game.
    if (!active() || e.code !== 'Space' || e.target instanceof HTMLButtonElement || dialogOpen()) return;
    e.preventDefault();
    if (e.repeat) return;
    space = true;
    onPress();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') space = false;
  });
  return { holding: () => active() && (space || pointers.size > 0) };
}

const WALK_KEYS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
export type Shortcut = 'act' | 'ride' | 'journal' | 'map' | 'decorate' | 'chat' | 'friends';
const SHORTCUTS: Record<string, Shortcut> = { Space: 'act', KeyE: 'act', KeyR: 'ride', KeyI: 'journal', KeyJ: 'journal', KeyM: 'map', KeyB: 'decorate', KeyT: 'chat', KeyF: 'friends' };

/** How far a finger moves before it is a stick and not a tap, and for full speed, in CSS pixels. */
const STICK_START = 9;
const STICK_FULL = 38;
const TAP_MS = 280;

/**
 * For the world: drag anywhere for a thumbstick, or use WASD or the arrow keys. A quick tap is
 * reported with its place. `stick` is the element that shows where the thumb is.
 */
export function bindWalking(surface: HTMLElement, stick: HTMLElement, active: () => boolean, on: { tap(x: number, y: number): void; hover(x: number, y: number): void; shortcut(s: Shortcut): void }) {
  const keys = new Set<string>();
  let acting = false;
  let thumb: { id: number; x: number; y: number; dx: number; dy: number; moved: boolean; at: number } | null = null;
  const knob = stick.firstElementChild as HTMLElement;

  const drop = () => {
    thumb = null;
    stick.hidden = true;
  };
  const release = () => {
    keys.clear();
    acting = false;
    drop();
  };
  surface.addEventListener('pointerdown', (e) => {
    if (!active() || thumb || e.button !== 0 || isControl(e.target)) return;
    e.preventDefault();
    thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false, at: performance.now() };
  });
  window.addEventListener('pointermove', (e) => {
    if (!thumb && active() && e.pointerType === 'mouse' && !isControl(e.target)) on.hover(e.clientX, e.clientY);
    if (thumb?.id !== e.pointerId) return;
    thumb.dx = e.clientX - thumb.x;
    thumb.dy = e.clientY - thumb.y;
    const reach = Math.hypot(thumb.dx, thumb.dy);
    if (reach > STICK_START) thumb.moved = true;
    if (!thumb.moved) return;
    // The base trails along, so turning back is always a short way.
    if (reach > STICK_FULL * 1.4) {
      const extra = 1 - (STICK_FULL * 1.4) / reach;
      thumb.x += thumb.dx * extra;
      thumb.y += thumb.dy * extra;
    }
    stick.hidden = false;
    stick.style.transform = `translate(${thumb.x}px, ${thumb.y}px)`;
    const scale = Math.min(1, STICK_FULL / reach);
    knob.style.transform = `translate(${thumb.dx * scale}px, ${thumb.dy * scale}px)`;
  });
  window.addEventListener('pointerup', (e) => {
    if (thumb?.id !== e.pointerId) return;
    const { moved, at, x, y } = thumb;
    drop();
    if (!moved && active() && performance.now() - at < TAP_MS) on.tap(x, y);
  });
  window.addEventListener('pointercancel', (e) => {
    if (thumb?.id === e.pointerId) drop();
  });
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release();
  });
  window.addEventListener('keydown', (e) => {
    if (!active() || isTyping(e.target) || dialogOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (WALK_KEYS[e.code]) {
      e.preventDefault();
      keys.add(e.code);
      return;
    }
    const shortcut = SHORTCUTS[e.code];
    if (!shortcut || (e.target instanceof HTMLButtonElement && e.code === 'Space')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (shortcut === 'act') acting = true;
    on.shortcut(shortcut);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (SHORTCUTS[e.code] === 'act') acting = false;
  });

  return {
    release,
    acting: () => active() && acting,
    direction(): { x: number; y: number } {
      if (!active()) return { x: 0, y: 0 };
      if (thumb?.moved) {
        const reach = Math.hypot(thumb.dx, thumb.dy);
        // Nothing near the middle, and full speed well before the rim.
        const speed = reach < 6 ? 0 : Math.min(1, 0.35 + (reach / STICK_FULL) * 0.75);
        return reach === 0 ? { x: 0, y: 0 } : { x: (thumb.dx / reach) * speed, y: (thumb.dy / reach) * speed };
      }
      let x = 0;
      let y = 0;
      for (const key of keys) {
        x += WALK_KEYS[key]![0];
        y += WALK_KEYS[key]![1];
      }
      return { x: Math.sign(x), y: Math.sign(y) };
    },
  };
}
