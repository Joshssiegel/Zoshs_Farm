import { portrait } from '../art/people';
import { itemImage } from '../art/things';
import { countOf, isItem, itemInfo, type ItemId } from '../logic/items';
import { myself, type Session } from '../session/session';
import { letterFor, MAX_NOTE, type Letter, type Mailbox } from '../world/mail';
import type { PlayerId, WorldEvent } from '../world/state';
import { button, h, picture } from './dom';
import { row } from './journal';
import type { Panel } from './panel';

type Mate = Mailbox['mates'][number];

/** Closed sooner than this, a letter has not been read: that was the second tap of a double one. */
const GLANCE_MS = 700;

/** Keeps `--seen` at the height a phone's keyboard leaves free, so that the window shrinks to it and scrolls. */
function makeRoom(): () => void {
  const view = window.visualViewport;
  const { style } = document.documentElement;
  const measure = () => style.setProperty('--seen', `${Math.round(view!.height)}px`);
  view?.addEventListener('resize', measure);
  return () => {
    view?.removeEventListener('resize', measure);
    style.removeProperty('--seen');
  };
}

/** The windows at the mailbox: a letter to read, and paper to write one on. */
export function createMail(panel: Panel, getSession: () => Session, on: { toast(text: string): void; empty(): void }) {
  /** What is being written, kept if the window is closed half way. */
  let draft: { to: PlayerId; text: string; item: ItemId | null } | null = null;
  /** The note that is on its way to the mailbox. */
  let sending: string | null = null;
  /** The paper on screen, if it is. */
  let paper: { shown(): boolean; sent(): void; refused(reason: string): void } | null = null;
  let tidy: (() => void) | null = null;

  function read(letter: Letter): void {
    const me = myself(getSession());
    const mate = me.mail?.mates.find((m) => m.id === letter.from);
    // Something from a newer version stays in the envelope until this phone has that too.
    const strange = letter.item !== undefined && !isItem(letter.item);
    const face = letter.from === 'maple' ? portrait('maple') : mate ? portrait(mate.look) : null;
    const gift = letter.item && !strange && h('div', 'tucked', picture(itemImage(letter.item)), h('span', '', 'Tucked inside: ', h('strong', '', itemInfo(letter.item).name)));
    const sheet = h('div', 'letter',
      face && picture(face, 'stamp'),
      h('p', 'to', `To ${me.name},`),
      h('p', 'words', letter.text),
      h('p', 'from', letter.name),
      gift || null,
      strange && h('p', 'tucked', 'There is something tucked inside that this version of the game does not know. Load the game again to get it. The letter will wait.'),
    );
    const shut = h('div', 'row', button(strange ? 'Leave it for now' : gift ? 'Take it' : 'Put it away', () => panel.close(), { className: 'big' }));
    const opened = Date.now();
    panel.show('A letter for you', [{ tab: 'Letter', render: () => [sheet, shut] }], 0, () => {
      if (!strange && Date.now() - opened > GLANCE_MS) getSession().send({ type: 'takeNote', id: letter.id });
    });
  }

  function choose(): void {
    const mates = () => myself(getSession()).mail?.mates ?? [];
    const render = () => {
      const all = mates();
      if (all.length === 0) return [h('p', 'lead post', 'Nobody else lives here yet. Once a friend does, you can leave them a note in here, even while they are away.')];
      return [
        h('p', 'lead post', 'Leave a note for someone. Their flag goes up, and it waits for them until they read it.'),
        ...all.map((mate) => row(portrait(mate.look), mate.name, [mate.waiting ? 'Your note is waiting to be read.' : getSession().world.players[mate.id] ? 'Here now' : 'Away'], mate.waiting ? [] : [button('Write', () => write(mate))])),
      ];
    };
    panel.show('Mailbox', [{ tab: 'Mailbox', render }]);
  }

  function write(mate: Mate): void {
    const note = draft?.to === mate.id ? draft : (draft = { to: mate.id, text: '', item: null });
    const { bag } = myself(getSession());
    if (note.item && countOf(bag, note.item) < 1) note.item = null;
    const words = h('input', '');
    words.maxLength = MAX_NOTE;
    words.value = note.text;
    words.placeholder = 'Write one line';
    words.autocomplete = 'off';
    words.enterKeyHint = 'done';
    words.setAttribute('aria-label', `Your note to ${mate.name}`);
    const leave = h('button', 'big', 'Leave it');
    const word = h('p', 'word');
    word.setAttribute('role', 'status');
    const chosen = h('p', 'lead');
    const items = (Object.keys(bag) as ItemId[]).filter(isItem);
    const pieces = items.map((id) => {
      const piece = h('button', 'piece', picture(itemImage(id)), h('span', '', `×${countOf(bag, id)}`));
      piece.type = 'button';
      piece.setAttribute('aria-label', itemInfo(id).name);
      piece.addEventListener('click', () => {
        note.item = note.item === id ? null : id;
        draw();
      });
      return piece;
    });
    const draw = () => {
      const busy = sending !== null;
      leave.disabled = busy || words.value.trim() === '';
      words.disabled = busy;
      chosen.textContent = note.item ? `Tucked in: ${itemInfo(note.item).name}` : 'Tuck something in?';
      pieces.forEach((piece, i) => {
        const on = items[i] === note.item;
        piece.disabled = busy;
        piece.classList.toggle('on', on);
        piece.setAttribute('aria-pressed', String(on));
      });
      if (busy) word.textContent = 'On its way to the mailbox. Keep the game open until it is in.';
    };
    // The paper comes first, where a phone's keyboard cannot cover it.
    const form = h('form', 'writing',
      h('div', 'letter', h('p', 'to', `To ${mate.name},`), words, h('p', 'from', myself(getSession()).name)),
      word,
      items.length > 0 && chosen,
      items.length > 0 && h('div', 'pieces scrolls', ...pieces),
      h('div', 'row', leave),
    );
    words.addEventListener('input', () => {
      note.text = words.value;
      word.textContent = '';
      draw();
    });
    // Enter only puts the pen down, so that nobody sends a note before tucking something in.
    words.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (leave.disabled) words.blur();
      else leave.focus();
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (leave.disabled) return;
      sending = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      getSession().send({ type: 'leaveNote', to: mate.id, id: sending, text: words.value, item: note.item });
      draw();
    });
    draw();
    const mine = {
      // The window can be shut without a word, when the game is put away.
      shown: () => panel.open && form.isConnected,
      sent: () => panel.close(),
      refused(reason: string) {
        draw();
        word.textContent = reason;
      },
    };
    // Built once, so that nothing typed is lost when the window is drawn again.
    tidy?.();
    tidy = makeRoom();
    panel.show('A note', [{ tab: 'Note', render: () => [form] }], 0, () => {
      tidy?.();
      tidy = null;
      if (paper === mine) paper = null;
    });
    paper = mine;
    // On a phone the keyboard waits to be asked for.
    if (matchMedia('(hover: hover)').matches) words.focus();
  }

  return {
    /** The player has walked up to the mailbox and wants to know. */
    open(): void {
      if (panel.open) return;
      const { mail } = myself(getSession());
      const letter = letterFor(myself(getSession()));
      const [mate, ...others] = mail?.mates ?? [];
      const mates = mail?.mates ?? [];
      const unsent = sending !== null && mates.find((m) => m.id === draft?.to);
      if (letter) read(letter);
      else if (!mail) on.empty();
      else if (unsent) write(unsent);
      else if (mate && others.length === 0 && !mate.waiting) write(mate);
      else choose();
    },
    /** The host has the note, or will not take it. */
    hear(e: Extract<WorldEvent, { type: 'noteLeft' | 'noteRefused' }>): void {
      if (e.id !== sending) return;
      sending = null;
      if (!paper?.shown()) paper = null;
      if (e.type === 'noteLeft') {
        draft = null;
        on.toast(`Your note is in the mailbox for ${e.name}.`);
        paper?.sent();
      } else if (paper) paper.refused(e.reason);
      else on.toast(`Your note was not left. ${e.reason}`);
    },
  };
}
