import { personSprite } from '../art/people';
import type { LookId, Player } from '../world/state';
import { button, element, h, picture } from './dom';

/** The title card. New farmers pick who they are; everyone else just carries on. */
export function showTitle(player: Player | null, on: { preview(look: LookId): void; start(name: string, look: LookId): void }): void {
  const box = element('title');
  const finish = (name: string, look: LookId) => {
    box.hidden = true;
    on.start(name, look);
  };
  const heading = [h('h1', '', 'Zosh’s Farm'), h('p', '', 'a cozy little valley')];
  if (player) {
    box.replaceChildren(h('div', 'box', ...heading, button(`Welcome back, ${player.name}`, () => finish(player.name, player.look), { className: 'big' })));
    box.hidden = false;
    return;
  }
  let look: LookId = 'pine';
  const name = h('input', '');
  name.id = 'name';
  name.maxLength = 12;
  name.value = 'Zosh';
  name.autocomplete = 'off';
  name.setAttribute('aria-label', 'Your name');
  const looks = (['pine', 'berry'] as const).map((id) => {
    const b = button('', () => {
      look = id;
      for (const other of looks) other.classList.toggle('on', other === b);
      on.preview(id);
    }, { className: id === look ? 'look on' : 'look' });
    b.append(picture(personSprite(id, 'down', 0).image));
    b.setAttribute('aria-label', id === 'pine' ? 'Blue hat, green coat' : 'Yellow hat, pink coat');
    return b;
  });
  const form = h('form', 'box', ...heading, h('p', '', 'Who are you?'), h('div', 'row', ...looks), name, h('button', 'big', 'Start the farm'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    name.blur();
    finish(name.value.trim() || 'Zosh', look);
  });
  box.replaceChildren(form);
  box.hidden = false;
}
