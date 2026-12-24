import { levelFor, totalCatches } from '../logic/progress';
import type { SaveData } from '../state/save';
import { setIcon } from './icons';

export function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}

/** Writes only on change, so screen readers are not told the same thing every frame. */
function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function createHud(on: { night(): void; mute(): void; fish(keyboard: boolean): void }) {
  const stats = element('stats');
  const msg = element('msg');
  const night = element<HTMLButtonElement>('night');
  const mute = element<HTMLButtonElement>('mute');
  const fish = element<HTMLButtonElement>('fish');
  night.addEventListener('click', () => on.night());
  mute.addEventListener('click', () => on.mute());
  // A click made from the keyboard has no click count.
  fish.addEventListener('click', (e) => on.fish(e.detail === 0));
  setIcon(fish, 'fish', 'Fish collection');
  return {
    fishButton: fish,
    allowCollection(allowed: boolean) {
      fish.disabled = !allowed;
    },
    show(save: SaveData) {
      setText(stats, `Lv ${levelFor(save.xp)} · ${totalCatches(save)} fish`);
      // Night shows what a press switches to; sound shows how it is now.
      setIcon(night, save.settings.night ? 'sun' : 'moon', save.settings.night ? 'Switch to day' : 'Switch to night');
      setIcon(mute, save.settings.muted ? 'muted' : 'sound', save.settings.muted ? 'Unmute' : 'Mute');
    },
    say(text: string) {
      setText(msg, text);
    },
  };
}
