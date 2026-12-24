import { itemImage } from '../art/things';
import { countOf, FURNITURE, FURNITURE_IDS, type FurnitureId } from '../logic/items';
import { myself, type Session } from '../session/session';
import { cannotPlace } from '../world/act';
import { TILE } from '../world/map';
import { placedAt } from '../world/space';
import type { Ghost } from '../scenes/worldView';
import { button, element, h, picture } from './dom';

/** Decorating: pick a piece from the shelf at the bottom, then tap where it goes. */
export function createDecorator(getSession: () => Session, changed: () => void) {
  const bar = element('shelf');
  let open = false;
  let chosen: FurnitureId | null = null;
  let hover: { x: number; y: number } | null = null;

  const draw = () => {
    const { bag, map } = myself(getSession());
    const place = map === 'house' ? 'in' : 'out';
    const owned = FURNITURE_IDS.filter((id) => countOf(bag, id) > 0 && (FURNITURE[id].where === 'any' || FURNITURE[id].where === place));
    if (chosen && !owned.includes(chosen)) chosen = null;
    chosen ??= owned[0] ?? null;
    const pieces = owned.map((id) => {
      const b = h('button', id === chosen ? 'piece on' : 'piece', picture(itemImage(id)), h('span', '', `×${countOf(bag, id)}`));
      b.type = 'button';
      b.setAttribute('aria-label', FURNITURE[id].name);
      b.addEventListener('click', () => {
        chosen = id;
        draw();
      });
      return b;
    });
    const hint = chosen ? `${FURNITURE[chosen].name}: tap a spot. Tap furniture to pick it up.` : `No ${place === 'in' ? 'indoor' : 'garden'} furniture in your bag. Tap a piece to pick it up.`;
    bar.replaceChildren(h('div', 'speech', h('p', 'grow', hint), button('Done', close)), h('div', 'pieces scrolls', ...pieces));
  };
  const close = () => {
    if (!open) return;
    open = false;
    hover = null;
    bar.hidden = true;
    changed();
  };

  return {
    get open() {
      return open;
    },
    start(item: FurnitureId | null = null) {
      open = true;
      chosen = item;
      bar.hidden = false;
      draw();
      changed();
    },
    close,
    refresh() {
      if (open) draw();
    },
    /** A tap on the world, in world pixels. */
    tap(px: number, py: number) {
      const session = getSession();
      const x = Math.floor(px / TILE);
      const y = Math.floor(py / TILE);
      const there = placedAt(session.world, myself(session).map, x, y);
      if (there && (!chosen || FURNITURE[there.item].solid || !FURNITURE[chosen].solid)) session.send({ type: 'pickUp', x, y });
      else if (chosen) session.send({ type: 'place', item: chosen, x, y });
      hover = null;
    },
    hover: (px: number, py: number) => void (hover = { x: Math.floor(px / TILE), y: Math.floor(py / TILE) }),
    ghost(): Ghost | null {
      if (!open || !chosen || !hover) return null;
      const session = getSession();
      return { item: chosen, ...hover, ok: cannotPlace(session.world, myself(session), chosen, hover.x, hover.y) === null };
    },
  };
}
