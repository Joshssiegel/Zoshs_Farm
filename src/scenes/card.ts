import { element, picture } from '../ui/dom';

/** How long the card ignores its buttons, so the last frantic tap of a mini-game cannot close it. */
const GUARD_MS = 400;

export interface CardContent {
  badge: string | null;
  name: string;
  image: HTMLCanvasElement;
  info: string;
  detail: string;
  extra: string | null;
  buttons: readonly { label: string; act(): void }[];
}

/** The card for a catch or a new friend. Only its buttons close it. */
export function createCard() {
  const card = element('card');
  const badge = element('cnew');
  const extra = element('clevel');
  const frame = element('cpic');
  const row = element('cbuttons');
  let guard = 0;
  // A tap that starts inside the guard does not count, even if the finger lifts after it.
  let early = false;
  let guarded = false;
  card.addEventListener('pointerdown', () => (early = guarded), { capture: true });

  return {
    hide() {
      card.hidden = true;
      window.clearTimeout(guard);
    },
    show(content: CardContent) {
      window.clearTimeout(guard);
      badge.hidden = content.badge === null;
      badge.textContent = content.badge;
      element('cname').textContent = content.name;
      element('cinfo').textContent = content.info;
      element('ccount').textContent = content.detail;
      extra.hidden = content.extra === null;
      extra.textContent = content.extra;
      frame.replaceChildren(picture(content.image, 'fc'));
      const buttons = content.buttons.map(({ label, act }) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        // A disabled button takes neither taps nor Enter or Space.
        b.disabled = true;
        b.addEventListener('click', (e) => {
          if (!early || e.detail === 0) act();
        });
        return b;
      });
      row.replaceChildren(...buttons);
      guarded = true;
      guard = window.setTimeout(() => {
        guarded = false;
        for (const b of buttons) b.disabled = false;
      }, GUARD_MS);
      card.hidden = false;
    },
  };
}

export type Card = ReturnType<typeof createCard>;
