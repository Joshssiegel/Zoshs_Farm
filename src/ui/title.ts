import { personSprite } from '../art/people';
import { readCode, type Membership } from '../state/farms';
import { LOOK_IDS, type LookId, type Player } from '../world/state';
import { button, element, h, picture } from './dom';

const LOOK_NAMES: Record<LookId, string> = {
  pine: 'Blue hat, green coat', berry: 'Yellow hat, pink coat', plum: 'Hair in a bun, purple coat', honey: 'Flat cap, yellow coat', moss: 'Straw hat, green dress', sky: 'Pink hat, blue coat',
};

export interface TitleOptions {
  /** The player on this device's own farm, if there is one. */
  solo: Player | null;
  farms(): readonly Membership[];
  preview(look: LookId): void;
  /** Starts or carries on with the farm on this device. */
  start(name: string, look: LookId): void;
  /** Goes to a shared farm this device already belongs to. */
  visit(farm: Membership): void;
  /** Goes to a shared farm for the first time. */
  join(code: string, name: string, look: LookId): void;
  /** Comes back to a shared farm on another device, as yourself. */
  adopt(code: string, key: string): void;
  /** Whose farm a code is for, or what is wrong. */
  ask(code: string): Promise<{ farm: string; here: string[] } | 'missing' | null>;
}

/** The title card: carry on, start afresh, or go to a friend's farm. */
export function createTitle(options: TitleOptions) {
  const box = element('title');
  const heading = () => [h('h1', '', 'Zosh’s Farm'), h('p', '', 'a cozy little valley')];
  const show = (...children: (Node | string | false)[]) => {
    box.replaceChildren(h('div', 'box', ...children));
    box.hidden = false;
  };
  const plain = (label: string, act: () => void) => button(label, act, { className: 'plain' });

  /** Name and looks, for a new farm or a new neighbour. */
  const whoAreYou = (label: string, fallback: string, done: (name: string, look: LookId) => void) => {
    let look: LookId = options.solo?.look ?? 'pine';
    const name = h('input', '');
    name.id = 'name';
    name.maxLength = 12;
    name.value = options.solo?.name ?? fallback;
    name.placeholder = 'Your name';
    name.required = fallback === '';
    name.autocomplete = 'off';
    name.setAttribute('aria-label', 'Your name');
    const looks = LOOK_IDS.map((id) => {
      const b = button('', () => {
        look = id;
        for (const other of looks) other.classList.toggle('on', other === b);
        options.preview(id);
      }, { className: id === look ? 'look on' : 'look' });
      b.append(picture(personSprite(id, 'down', 0).image));
      b.setAttribute('aria-label', LOOK_NAMES[id]);
      return b;
    });
    const form = h('form', '', h('div', 'row looks many', ...looks), name, h('button', 'big', label));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      name.blur();
      done(name.value.trim() || fallback || 'Friend', look);
    });
    return form;
  };

  const home = (note = '') => {
    const { solo } = options;
    const farms = options.farms();
    const said = note !== '' && h('p', 'note', note);
    if (!solo && farms.length === 0) {
      show(...heading(), said, h('p', '', 'Who are you?'), whoAreYou('Start the farm', 'Zosh', options.start), plain('Join a friend’s farm', () => enterCode()));
      return;
    }
    show(
      ...heading(), said,
      ...farms.map((farm) => button(`Go to ${farm.farm}’s farm`, () => options.visit(farm), { className: 'big' })),
      solo ? button(farms.length > 0 ? 'Solo farm, on this device' : `Welcome back, ${solo.name}`, () => options.start(solo.name, solo.look), { className: farms.length > 0 ? 'plain' : 'big' }) : plain('Start my own farm', () => {
        show(...heading(), h('p', '', 'Who are you?'), whoAreYou('Start the farm', 'Zosh', options.start), plain('Back', () => home()));
      }),
      plain('Join a friend’s farm', () => enterCode()),
    );
  };

  const enterCode = (note = '') => {
    const code = h('input', '');
    code.placeholder = 'Code or link';
    code.autocomplete = 'off';
    code.autocapitalize = 'none';
    code.spellcheck = false;
    code.setAttribute('aria-label', 'Farm code or link');
    const form = h('form', '', code, h('button', 'big', 'Find it'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      code.blur();
      const read = readCode(code.value);
      if (read?.key) options.adopt(read.code, read.key);
      else if (read) invited(read.code);
      else enterCode('That does not look like a farm code.');
    });
    show(...heading(), h('p', '', 'Paste the link, or type the code.'), note !== '' && h('p', 'note', note), form, plain('Back', () => home()));
    code.focus();
  };

  /** Someone has a farm's code. Finds out whose it is before asking who they are. */
  const invited = (code: string) => {
    const known = options.farms().find((f) => f.code === code);
    if (known) {
      show(...heading(), button(`Go to ${known.farm}’s farm`, () => options.visit(known), { className: 'big' }), plain('Somewhere else', () => home()));
      return;
    }
    show(...heading(), h('p', '', 'Looking for the farm...'));
    void options.ask(code).then((found) => {
      if (found === null) show(...heading(), h('p', 'note', 'Could not reach the farm. Are you online?'), button('Try again', () => invited(code), { className: 'big' }), plain('Back', () => home()));
      else if (found === 'missing') home('There is no farm with that code.');
      else {
        const there = found.here.length > 0 ? ` ${found.here.join(' and ')} ${found.here.length === 1 ? 'is' : 'are'} there now.` : '';
        show(...heading(), h('p', '', `You are invited to ${found.farm}’s farm!${there}`), h('p', '', 'Who are you?'), whoAreYou('Come on in', '', (name, look) => options.join(code, name, look)), plain('Not now', () => home()));
      }
    });
  };

  return { home, invited, wait: (text: string, cancel: () => void) => show(...heading(), h('p', '', text), plain('Never mind', cancel)), hide: () => void (box.hidden = true) };
}
