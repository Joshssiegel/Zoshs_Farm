import { MAX_SAY } from '../world/act';
import type { Emote } from '../world/state';
import type { Remark } from '../session/wire';
import { button, element, h } from './dom';

const FACES: readonly [Emote, string][] = [['wave', 'Wave'], ['heart', '♥'], ['laugh', 'Ha ha'], ['music', '♪']];

/** "3:15 PM" for today, and with the date before that. */
function when(at: number): string {
  const then = new Date(at);
  const time = then.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return then.toDateString() === new Date().toDateString() ? time : `${then.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

/** The box for waving, for saying something, and for reading what was said. */
export function createGreeter(on: { emote(emote: Emote): void; say(text: string): void }) {
  const form = element<HTMLFormElement>('greet');
  const words = h('input', '');
  words.maxLength = MAX_SAY;
  words.placeholder = 'Say something';
  words.autocomplete = 'off';
  words.enterKeyHint = 'send';
  words.setAttribute('aria-label', 'Say something');
  let firstMissed: number | null = null;
  const close = () => {
    words.blur();
    form.hidden = true;
  };
  const faces = FACES.map(([emote, label]) => button(label, () => {
    close();
    on.emote(emote);
  }));
  const say = h('button', '', 'Say');
  // The page keeps touches from scrolling anything but `scrolls`.
  const past = h('div', 'past scrolls');
  past.setAttribute('role', 'log');
  past.setAttribute('aria-label', 'What was said');
  past.tabIndex = 0;
  form.append(past, h('div', 'faces', ...faces), h('div', 'line', words, say, button('✕', close)));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = words.value.trim();
    words.value = '';
    close();
    if (text) on.say(text);
  });
  form.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') close();
  });
  return {
    get open() {
      return !form.hidden;
    },
    /** Shows what was said, with a line above the first of the ones that were `missed`. */
    show(said: readonly Remark[], me: string, missed: readonly Remark[]) {
      const atEnd = form.hidden || past.scrollHeight - past.scrollTop - past.clientHeight < 30;
      const opening = form.hidden;
      if (opening) firstMissed = missed[0]?.at ?? null;
      past.replaceChildren(...(said.length === 0 ? [h('div', 'empty', 'Nothing said yet.')] : said.flatMap((r) => [
        ...(r.at === firstMissed ? [h('div', 'missed', 'New')] : []),
        h('p', r.from === me ? 'mine' : '', h('strong', '', `${r.name}:`), ` ${r.text} `, h('small', '', when(r.at))),
      ])));
      form.hidden = false;
      const mark = past.querySelector<HTMLElement>('.missed');
      if (opening && mark) past.scrollTop = mark.offsetTop;
      else if (atEnd) past.scrollTop = past.scrollHeight;
      if (!opening) return;
      // On a phone the keyboard would cover the farm, so it waits to be asked for.
      if (matchMedia('(hover: hover)').matches) words.focus();
    },
    close,
  };
}
