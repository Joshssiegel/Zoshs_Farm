import { seenAt } from '../world/seats';
import type { PlayerId, World } from '../world/state';
import { element, h, setText } from './dom';
import { layTags, type Rect, type Size, type TagLayout } from './tagLayout';

const SPEECH_SECONDS = 6;
/** Closer to the edge than the buttons, but not touching it. */
const MARGIN = 4;

interface Tag {
  name: HTMLElement;
  speech: HTMLElement | null;
  /** Seconds left of what they said. */
  left: number;
}

/** Friends' names, and what anyone says, floating over the people they belong to. */
export function createTags(toScreen: (x: number, y: number) => { x: number; y: number }) {
  const layer = element('tags');
  const ui = element('ui');
  /** What bubbles keep clear of. */
  const busy = ['status', 'tools', 'greet'].map(element);
  const shown = new Map<PlayerId, Tag>();
  let last: TagLayout | undefined;

  // Measured once each, as asking the page every frame would be slow.
  let sizes = new WeakMap<HTMLElement, Size>();
  let bounds: Rect = { x: 0, y: 0, w: 0, h: 0 };
  const rectOf = (node: HTMLElement): Rect => {
    const { x, y, width: w, height: h } = node.getBoundingClientRect();
    return { x, y, w, h };
  };
  new ResizeObserver(() => {
    sizes = new WeakMap();
    const { x, y, w, h } = rectOf(ui);
    bounds = { x: x - MARGIN, y: y - MARGIN, w: w + 2 * MARGIN, h: h + 2 * MARGIN };
  }).observe(layer);
  const sizeOf = (node: HTMLElement): Size | null => {
    let size = sizes.get(node);
    if (!size) {
      size = { w: node.offsetWidth, h: node.offsetHeight };
      if (size.w === 0) return null;
      sizes.set(node, size);
    }
    return size;
  };

  const tagFor = (id: PlayerId) => {
    let tag = shown.get(id);
    if (!tag) {
      const name = h('span', '');
      layer.append(name);
      shown.set(id, (tag = { name, speech: null, left: 0 }));
    }
    return tag;
  };
  const hush = (tag: Tag) => {
    tag.speech?.remove();
    tag.speech = null;
  };
  const put = (node: HTMLElement, at: Rect | undefined) => {
    if (at) node.style.transform = `translate(${at.x}px, ${at.y}px)`;
  };

  return {
    say(id: PlayerId, text: string) {
      const tag = tagFor(id);
      hush(tag);
      tag.speech = h('p', '', text);
      tag.left = SPEECH_SECONDS;
      layer.append(tag.speech);
    },
    show(world: World, me: PlayerId, camera: { x: number; y: number }, dt: number) {
      const map = world.players[me]?.map;
      for (const [id, tag] of shown) {
        if (tag.speech && (tag.left -= dt) <= 0) hush(tag);
        if (world.players[id]) continue;
        hush(tag);
        tag.name.remove();
        shown.delete(id);
      }
      const people = Object.values(world.players).flatMap((player) => {
        if (player.id === me && !shown.has(me)) return [];
        const tag = tagFor(player.id);
        const here = player.map === map;
        tag.name.hidden = !here || player.id === me;
        if (tag.name.textContent !== player.name) sizes.delete(tag.name);
        setText(tag.name, player.name);
        if (tag.speech) {
          tag.speech.hidden = !here;
          tag.speech.classList.toggle('mine', player.id === me);
        }
        if (!here) return [];
        const seen = seenAt(world, player);
        const [x, y] = [Math.round(seen.x) - camera.x, Math.round(seen.y) - camera.y];
        const at = toScreen(x, y - (player.riding ? 52 : 37));
        return [{ id: player.id, tag, x: at.x, head: at.y, feet: toScreen(x, y + 2).y, name: tag.name.hidden ? null : sizeOf(tag.name), speech: tag.speech && sizeOf(tag.speech) }];
      });
      if (people.length === 0) return;
      people.sort((a, b) => b.tag.left - a.tag.left);
      const talking = people.some((p) => p.speech);
      last = layTags(people, bounds, talking ? busy.map(rectOf).filter((r) => r.w > 0) : [], last);
      for (const { id, tag } of people) {
        put(tag.name, last.names.get(id));
        const bubble = last.bubbles.get(id);
        if (!tag.speech || !bubble) continue;
        put(tag.speech, bubble);
        tag.speech.classList.toggle('near', bubble.tail !== null);
        tag.speech.style.setProperty('--tail', `${bubble.tail ?? 0}px`);
      }
    },
  };
}
