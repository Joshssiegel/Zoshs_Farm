import { MAX_SAY } from '../world/act';
import type { Emote } from '../world/state';
import { button, element, h } from './dom';

const FACES: readonly [Emote, string][] = [['wave', 'Wave'], ['heart', '♥'], ['laugh', 'Ha ha'], ['music', '♪']];

/** The box for waving and for saying something. */
export function createGreeter(on: { emote(emote: Emote): void; say(text: string): void }) {
  const form = element<HTMLFormElement>('greet');
  const words = h('input', '');
  words.maxLength = MAX_SAY;
  words.placeholder = 'Say something';
  words.autocomplete = 'off';
  words.enterKeyHint = 'send';
  words.setAttribute('aria-label', 'Say something');
  const close = () => {
    words.blur();
    form.hidden = true;
  };
  const faces = FACES.map(([emote, label]) => button(label, () => {
    close();
    on.emote(emote);
  }));
  const say = h('button', '', 'Say');
  form.append(h('div', 'faces', ...faces), h('div', 'line', words, say, button('✕', close)));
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
    show() {
      form.hidden = false;
      // On a phone the keyboard would cover the farm, so it waits to be asked for.
      if (matchMedia('(hover: hover)').matches) words.focus();
    },
    close,
  };
}
