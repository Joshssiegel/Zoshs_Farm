import { button, element, h, ignoreOldPress, picture } from './dom';

export interface Choice {
  label: string;
  act(): void;
}

/** The speech box along the bottom, for people, signs and beds. */
export function createTalk(changed: () => void) {
  const box = element('talk');
  const appears = ignoreOldPress(box);
  let open = false;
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
      const buttons = choices.map((c) => button(c.label, () => {
        close();
        c.act();
      }));
      box.replaceChildren(
        h('div', 'speech', face && picture(face, 'face'), h('div', '', h('strong', '', name), h('p', '', text))),
        h('div', 'row', ...buttons),
      );
      appears();
      box.hidden = false;
      open = true;
      changed();
      // So Space or Enter carries on the conversation.
      if (matchMedia('(hover: hover)').matches) buttons[0]?.focus();
    },
  };
}

export type Talk = ReturnType<typeof createTalk>;
