import { birdImage } from '../art/things';
import { BIRDS, type BirdId } from '../logic/birds';
import { birdName, MAX_NAME, type Player } from '../world/state';
import { button, h, picture } from './dom';
import type { Page } from './panel';

/** Naming a bird. `done` hears the name, which may be empty, and whether the bird should come along. */
export function namePages(me: Player, bird: BirdId, fresh: boolean, done: (name: string, along: boolean) => void): Page[] {
  const name = h('input', '');
  name.maxLength = MAX_NAME;
  name.value = me.birdNames[bird] ?? '';
  name.placeholder = BIRDS[bird].name;
  name.autocomplete = 'off';
  name.enterKeyHint = 'done';
  name.setAttribute('aria-label', 'Name');
  const other = fresh && me.companion && me.companion !== bird ? birdName(me, me.companion) : null;
  // The box comes first, where a phone's keyboard cannot cover it.
  const form = h('form', 'naming',
    h('p', 'lead', `What will you call your ${BIRDS[bird].name}?`),
    name,
    picture(birdImage(bird)),
    other !== null && h('p', 'lead', `Who comes with you? ${other} is with you now. The other one makes itself at home in your yard, and you can swap whenever you like: walk up to it there, or look under Birds in your journal.`),
    h('div', 'row',
      other !== null && button('Bring the new one', () => done(name.value, true)),
      h('button', '', other !== null ? `Stay with ${other}` : 'Save'),
    ),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    done(name.value, false);
  });
  // Built once, so that nothing typed is lost when the window is drawn again.
  return [{ tab: 'Name', render: () => [form] }];
}
