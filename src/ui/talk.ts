import { button, element, h, picture } from './dom';

export interface Choice {
  label: string;
  act(): void;
}

/** The speech box along the bottom, for people, signs and beds. */
export function createTalk(changed: () => void) {
  const box = element('talk');
  let open = false;
  /** Whether a finger has come down since the box opened. The tap that opened it must not also choose. */
  let pressed = false;
  window.addEventListener('pointerdown', () => void (pressed = true), { capture: true });
  const close = () => {
    if (!open) return;
    open = false;
    box.hidden = true;
    changed();
  };
  window.addEventListener('keydown', (e) => {
    if (open && e.code === 'Escape') close();
  });
  return {
    get open() {
      return open;
    },
    close,
    /** Every choice closes the box first, so its action can open another. */
    say(name: string, face: HTMLCanvasElement | null, text: string, choices: readonly Choice[]) {
      const buttons = choices.map((c) => {
        const b = button(c.label, () => {
          close();
          c.act();
        });
        // `detail` is 0 for a click from the keyboard.
        b.addEventListener('click', (e) => {
          if (e.detail > 0 && !pressed) e.stopImmediatePropagation();
        }, { capture: true });
        return b;
      });
      pressed = false;
      box.replaceChildren(
        h('div', 'speech', face && picture(face, 'face'), h('div', '', h('strong', '', name), h('p', '', text))),
        h('div', 'row', ...buttons),
      );
      box.hidden = false;
      open = true;
      changed();
      // So Space or Enter carries on the conversation.
      if (matchMedia('(hover: hover)').matches) buttons[0]?.focus();
    },
  };
}

export type Talk = ReturnType<typeof createTalk>;
