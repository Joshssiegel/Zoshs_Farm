import { collectionFor } from '../logic/collection';
import type { SaveData } from '../state/save';
import { drawFish, FISH_HEIGHT, FISH_WIDTH } from './fishSprites';
import { element } from './hud';
import { canvasPaint } from './pixels';

const SILHOUETTE = '#9c8466';

/**
 * The fish collection, as a modal dialog outside the game surface, so taps on it can never cast.
 * The dialog keeps focus inside itself and closes on Escape.
 */
export function createCollection(opener: HTMLButtonElement, read: () => SaveData) {
  const dialog = element<HTMLDialogElement>('collection');
  const found = element('found');
  const list = element('fishlist');
  let fromKeyboard = false;

  const row = ({ id, caught, name, rarity, count }: ReturnType<typeof collectionFor>['entries'][number]) => {
    const item = document.createElement('li');
    const canvas = document.createElement('canvas');
    canvas.width = FISH_WIDTH;
    canvas.height = FISH_HEIGHT;
    canvas.setAttribute('aria-hidden', 'true');
    drawFish(canvasPaint(canvas.getContext('2d')!), id, caught ? undefined : SILHOUETTE);
    const text = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = name;
    const detail = document.createElement('span');
    detail.textContent = caught ? `${rarity} · caught ${count}` : 'Not caught yet';
    text.append(title, detail);
    item.append(canvas, text);
    return item;
  };

  element('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    // A keyboard player gets focus back; after a tap, Space should return to the pond.
    if (fromKeyboard) opener.focus();
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });

  return {
    /** `keyboard` says whether the opening button was used from the keyboard. */
    open(keyboard: boolean) {
      const collection = collectionFor(read());
      fromKeyboard = keyboard;
      found.textContent = `${collection.found}/${collection.total} found`;
      list.replaceChildren(...collection.entries.map(row));
      dialog.showModal();
      list.scrollTop = 0;
    },
  };
}
