import { levelFor, totalCatches, type Angler } from '../logic/progress';
import { button, element, setText } from '../ui/dom';
import { setIcon } from './icons';

/** The bar and the message box over the close-up mini-games. */
export function createHud(on: { mute(): void; fish(): void; leave(): void; chat(): void; shared(): boolean }) {
  const stats = element('stats');
  const msg = element('msg');
  const choices = element('choices');
  const mute = element<HTMLButtonElement>('mute');
  const fish = element<HTMLButtonElement>('fish');
  const leave = element<HTMLButtonElement>('leave');
  const chat = element<HTMLButtonElement>('closechat');
  chat.addEventListener('click', () => on.chat());
  setIcon(chat, 'chat', 'Say something');
  mute.addEventListener('click', () => on.mute());
  fish.addEventListener('click', () => on.fish());
  leave.addEventListener('click', () => on.leave());
  setIcon(fish, 'fish', 'Fish collection');
  setIcon(leave, 'leave', 'Back to the valley');
  return {
    /** Null hides the collection button. */
    allowCollection(allowed: boolean | null) {
      fish.hidden = allowed === null;
      fish.disabled = !allowed;
    },
    /** Null hides the chat button. It never shows on a farm of your own. */
    allowChat(allowed: boolean | null) {
      chat.hidden = allowed === null || !on.shared();
      chat.disabled = !allowed;
    },
    /** Whether there is a moment to read and answer. */
    get canChat() {
      return !chat.hidden && !chat.disabled;
    },
    showAngler: (angler: Angler) => setText(stats, `Lv ${levelFor(angler.xp)} · ${totalCatches(angler)} fish`),
    showTitle: (text: string) => setText(stats, text),
    showMuted: (muted: boolean) => setIcon(mute, muted ? 'muted' : 'sound', muted ? 'Unmute' : 'Mute'),
    say(text: string) {
      setText(msg, text);
    },
    /** A button above the message, or none. */
    offer(label: string | null, act: () => void = () => {}) {
      choices.replaceChildren(...(label ? [button(label, act)] : []));
    },
  };
}

export type Hud = ReturnType<typeof createHud>;
