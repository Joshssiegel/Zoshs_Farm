import { seenAt } from '../world/seats';
import type { PlayerId, World } from '../world/state';
import { element, h, setText } from './dom';

const SPEECH_SECONDS = 6;

/** Friends' names, and what anyone says, floating over the people they belong to. */
export function createTags(toScreen: (x: number, y: number) => { x: number; y: number }) {
  const layer = element('tags');
  const shown = new Map<PlayerId, { box: HTMLElement; name: HTMLElement; speech: HTMLElement | null; left: number }>();

  const tagFor = (id: PlayerId) => {
    let tag = shown.get(id);
    if (!tag) {
      const name = h('span', '');
      const box = h('div', 'who', name);
      layer.append(box);
      shown.set(id, (tag = { box, name, speech: null, left: 0 }));
    }
    return tag;
  };
  const hush = (id: PlayerId) => {
    const tag = shown.get(id);
    tag?.speech?.remove();
    if (tag) tag.speech = null;
  };

  return {
    say(id: PlayerId, text: string) {
      const tag = tagFor(id);
      hush(id);
      tag.speech = h('p', '', text);
      tag.left = SPEECH_SECONDS;
      tag.box.prepend(tag.speech);
    },
    show(world: World, me: PlayerId, camera: { x: number; y: number }, dt: number) {
      const map = world.players[me]?.map;
      for (const [id, tag] of shown) {
        if (tag.speech && (tag.left -= dt) <= 0) hush(id);
        if (world.players[id]) continue;
        tag.box.remove();
        shown.delete(id);
      }
      for (const player of Object.values(world.players)) {
        if (player.id === me && !shown.has(me)) continue;
        const tag = tagFor(player.id);
        tag.box.hidden = player.map !== map;
        tag.name.hidden = player.id === me;
        setText(tag.name, player.name);
        const { x, y } = seenAt(world, player);
        const at = toScreen(Math.round(x) - camera.x, Math.round(y) - camera.y - (player.riding ? 52 : 37));
        tag.box.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
      }
    },
  };
}
