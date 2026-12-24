import { levelFor, totalCatches } from '../logic/progress';
import type { SaveData } from '../state/save';

export function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}

/** Writes only on change, so screen readers are not told the same thing every frame. */
function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function createHud(toggle: { night(): void; mute(): void }) {
  const stats = element('stats');
  const msg = element('msg');
  const night = element<HTMLButtonElement>('night');
  const mute = element<HTMLButtonElement>('mute');
  night.addEventListener('click', () => toggle.night());
  mute.addEventListener('click', () => toggle.mute());
  return {
    show(save: SaveData) {
      setText(stats, `Lv ${levelFor(save.xp)} · ${totalCatches(save)} fish`);
      setText(night, save.settings.night ? 'Day' : 'Night');
      setText(mute, save.settings.muted ? 'Unmute' : 'Mute');
    },
    say(text: string) {
      setText(msg, text);
    },
  };
}
