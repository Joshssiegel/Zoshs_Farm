import { birdImage } from '../art/things';
import { clockText, dayNumber, isNight } from '../logic/clock';
import { letterFor } from '../world/mail';
import type { World, Player, Target } from '../world/state';
import { maxHearts } from '../world/state';
import { drawHeart } from '../scenes/effects';
import { setIcon } from '../scenes/icons';
import { element, h, picture, setText } from './dom';

const ACTIONS: Record<Target['type'], string> = {
  foe: 'Bop', player: 'Hi!', friend: 'Pet', npc: 'Talk', bird: 'Offer', node: 'Gather', water: 'Fish', enter: 'Go in', leave: 'Go out', bed: 'Sleep', bench: 'Build', seat: 'Sit', stand: 'Get up', stove: 'Cook', sign: 'Read', mailbox: 'Look', wish: 'Lantern',
};

/** What the big button says. At the mailbox that depends on what is in it. */
function labelFor(target: Target | null, me: Player): string {
  if (target?.type === 'mailbox') return letterFor(me) ? 'Read' : me.mail ? 'Write' : ACTIONS.mailbox;
  return target ? ACTIONS[target.type] : 'Swing';
}

/** Hearts, clock, coins and the buttons over the world. */
export function createWorldHud(on: { act(down: boolean): void; ride(): void; journal(): void; map(): void; decorate(): void; friends(): void; chat(): void }) {
  const act = element<HTMLButtonElement>('act');
  const ride = element<HTMLButtonElement>('ride');
  const decorate = element<HTMLButtonElement>('decorate');
  const hearts = element<HTMLCanvasElement>('hearts');
  const toasts = element('toasts');
  let heartsShown = '';
  let birdShown = '';

  // On pointerdown rather than click, so it feels instant and can be held.
  act.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    act.setPointerCapture(e.pointerId);
    on.act(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) act.addEventListener(type, () => on.act(false));
  ride.addEventListener('click', () => on.ride());
  for (const [id, icon, label, press] of [['journal', 'book', 'Journal', on.journal], ['mapbutton', 'map', 'Map', on.map], ['decorate', 'hammer', 'Decorate', on.decorate], ['friends', 'friends', 'Friends', on.friends], ['chat', 'chat', 'Say something', on.chat]] as const) {
    const b = element<HTMLButtonElement>(id);
    setIcon(b, icon, label);
    b.addEventListener('click', () => press());
  }

  return {
    show(world: World, me: Player, target: Target | null, canDecorate: boolean, shared: boolean) {
      element('chat').hidden = !shared;
      setText(element('clock'), `${isNight(world.clock) ? '☾' : '☀'} Day ${dayNumber(world.clock)} · ${clockText(world.clock)}`);
      setText(element('coins'), String(me.coins));
      setText(act, labelFor(target, me));
      act.classList.toggle('hot', target !== null);
      decorate.hidden = !canDecorate;
      const most = maxHearts(me);
      const key = `${me.hearts}/${most}`;
      if (key !== heartsShown) {
        heartsShown = key;
        hearts.width = most * 8;
        hearts.height = 6;
        const ctx = hearts.getContext('2d')!;
        for (let i = 0; i < most; i++) drawHeart(ctx, i * 8, 0, i < me.hearts ? '#e5484d' : '#cdb393');
        hearts.setAttribute('aria-label', `${me.hearts} of ${most} hearts`);
        hearts.style.width = `${most * 8 * 2}px`;
      }
      const bird = me.companion && me.map === 'valley' ? me.companion : '';
      if (bird !== birdShown) {
        birdShown = bird;
        ride.hidden = !bird;
        if (bird) ride.replaceChildren(picture(birdImage(bird)));
      }
      ride.classList.toggle('on', me.riding);
      ride.setAttribute('aria-label', me.riding ? 'Hop off' : 'Ride');
    },
    /** A short note at the top that fades by itself. */
    toast(text: string, image: HTMLCanvasElement | null = null) {
      if (toasts.lastElementChild?.textContent === text) return;
      const note = h('div', 'toast', image && picture(image), h('span', '', text));
      toasts.append(note);
      while (toasts.children.length > 3) toasts.firstElementChild!.remove();
      window.setTimeout(() => note.remove(), 3600);
    },
  };
}

export type WorldHud = ReturnType<typeof createWorldHud>;
