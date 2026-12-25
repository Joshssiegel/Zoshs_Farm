import { element, h, ignoreOldPress } from './dom';

export interface Page {
  tab: string;
  /** Builds the page. Called again whenever something changes. */
  render(): Node[];
}

/** The one big window, used for the journal, shops and the workbench. It sits outside the game, so its taps never reach it. */
export function createPanel(changed: () => void) {
  const dialog = element<HTMLDialogElement>('panel');
  const appears = ignoreOldPress(dialog);
  const title = element('ptitle');
  const tabs = element('ptabs');
  const body = element('pbody');
  let pages: readonly Page[] = [];
  let current = 0;
  let onClose: (() => void) | null = null;

  const draw = () => {
    const top = body.scrollTop;
    tabs.hidden = pages.length < 2;
    tabs.replaceChildren(...pages.map((page, i) => {
      const tab = h('button', i === current ? 'tab on' : 'tab', page.tab);
      tab.type = 'button';
      tab.setAttribute('aria-pressed', String(i === current));
      tab.addEventListener('click', () => {
        current = i;
        body.scrollTop = 0;
        draw();
      });
      return tab;
    }));
    const parts = pages[current]!.render();
    // A page that is built only once is left where it is, so rows inside it stay scrolled as they were.
    if (parts.length !== body.childNodes.length || parts.some((part, i) => part !== body.childNodes[i])) body.replaceChildren(...parts);
    body.scrollTop = top;
  };

  element('pclose').addEventListener('click', () => dialog.close());
  // A tap on the dark surround closes it too.
  dialog.addEventListener('click', (e) => {
    const box = dialog.getBoundingClientRect();
    const outside = e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
    // Keyboard clicks have no place, and the window's own padding counts as inside.
    if (e.target === dialog && e.detail > 0 && outside) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const done = onClose;
    onClose = null;
    done?.();
    changed();
  });

  return {
    get open() {
      return dialog.open;
    },
    show(heading: string, content: readonly Page[], tab = 0, closed: (() => void) | null = null) {
      title.textContent = heading;
      pages = content;
      current = tab;
      onClose = closed;
      body.scrollTop = 0;
      draw();
      if (!dialog.open) {
        appears();
        dialog.showModal();
      }
      changed();
    },
    refresh() {
      // Not while someone is typing in it.
      if (dialog.open && !(document.activeElement instanceof HTMLInputElement && body.contains(document.activeElement))) draw();
    },
    /** Closes without telling whoever opened it, or tells them if `quiet` is false. */
    close(quiet = false) {
      if (quiet) onClose = null;
      if (dialog.open) dialog.close();
    },
  };
}

export type Panel = ReturnType<typeof createPanel>;
