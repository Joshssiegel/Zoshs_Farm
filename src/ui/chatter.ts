import type { Emote } from '../world/state';
import { element, h } from './dom';

const SHOWN_MS = 9000;
const MOST = 3;
const EMOTES: Record<Emote, string> = { wave: 'waves hello', heart: '♥', laugh: 'Ha ha', music: '♪' };

/** What people say while a close-up mini-game hides the world, and with it the speech over their heads. */
export function createChatter() {
  const list = element('chatter');
  const add = (name: string, text: string, mine: boolean) => {
    const line = h('p', mine ? 'mine' : '', h('strong', '', name), ` ${text}`);
    list.append(line);
    while (list.children.length > MOST) list.firstElementChild!.remove();
    window.setTimeout(() => line.remove(), SHOWN_MS);
  };
  return {
    say: (name: string, text: string, mine: boolean) => add(`${name}:`, text, mine),
    emote: (name: string, emote: Emote, mine: boolean) => add(emote === 'wave' ? name : `${name}:`, EMOTES[emote], mine),
    hug: (name: string) => add(name, 'gave you a hug ♥', false),
    /** Word from the valley, from nobody in particular. */
    note: (title: string, text: string) => add(title, text, false),
    clear: () => list.replaceChildren(),
  };
}
