import { addTo, countOf, isItem, type ItemId } from '../logic/items';
import { cleanLine, type LookId, type Player, type PlayerId, type WorldEvent } from './state';

/**
 * The mailbox by the home door. On a shared farm people leave each other notes in it: one line, and
 * one thing from their bag if they like. Its host keeps the post, because whoever a note is for may
 * be away. On a farm of your own it holds one letter from Maple.
 */

export interface Letter {
  id: string;
  /** Who wrote it, and what they were called then. */
  from: PlayerId | 'maple';
  name: string;
  text: string;
  /** Tucked in with it. It is nobody's until the letter is put away. */
  item?: ItemId;
}

export interface Note extends Letter {
  to: PlayerId;
}

/** All the post of a shared farm. */
export interface Post {
  /** Waiting to be read, oldest first. At most one from each person to each other. */
  notes: Note[];
  /** The last few notes each person has left, so that one sent twice over a bad line is left once. */
  left: Record<PlayerId, string[]>;
}

/** What one person may know of the post. */
export interface Mailbox {
  /** Waiting for them. */
  letters: Letter[];
  /** Everyone else who lives here, whether or not they are in, and whether a note to them still waits. */
  mates: { id: PlayerId; name: string; look: LookId; waiting: boolean }[];
}

export const MAX_NOTE = 60;
const REMEMBERED = 8;

export const WELCOME: Letter = {
  id: 'maple',
  from: 'maple',
  name: 'Mayor Maple',
  text: 'I have been meaning to write. The valley is cozier with you in it. When this flag is up, there is a letter for you. Friends who share a farm can leave each other notes, too. The cocoa in town is always on!',
};

/** The letter that has the flag up for this player, if there is one. */
export function letterFor(player: Player): Letter | null {
  if (player.mail === null) return null;
  if (player.mail) return player.mail.letters[0] ?? null;
  return player.welcomed ? null : WELCOME;
}

export function noPost(): Post {
  return { notes: [], left: {} };
}

export type LeaveNote = { to: PlayerId; id: string; text: string; item: ItemId | null };
type MailNews = Extract<WorldEvent, { type: 'noteLeft' | 'noteRefused' }>;

/**
 * Leaves a note, and moves the item from the bag into it, or does neither and says why.
 * `members` are all who live here. Asking again with the same `id` changes nothing.
 */
export function leaveNote(post: Post, members: Readonly<Record<PlayerId, Player>>, player: Player, { to, id, text, item }: LeaveNote): MailNews {
  const mate = to !== player.id && Object.hasOwn(members, to) ? members[to]! : null;
  const refuse = (reason: string): MailNews => ({ player: player.id, type: 'noteRefused', id, reason });
  if (!mate) return refuse('There is nobody by that name here.');
  const news: MailNews = { player: player.id, type: 'noteLeft', id, name: mate.name };
  const mine = post.left[player.id] ?? [];
  if (mine.includes(id)) return news;
  const line = cleanLine(text, MAX_NOTE);
  if (!line) return refuse('There is nothing on the paper yet.');
  if (post.notes.some((n) => n.from === player.id && n.to === to)) return refuse(`Your last note is still waiting for ${mate.name}.`);
  if (item && countOf(player.bag, item) < 1) return refuse('You no longer have what you tucked in.');
  if (item) addTo(player.bag, item, -1);
  post.notes.push({ id, from: player.id, to, name: player.name, text: line, ...(item && { item }) });
  post.left[player.id] = [...mine, id].slice(-REMEMBERED);
  return news;
}

/** Puts a letter away once it has been read. Returns it, or null if it already was. What was tucked in is now in the bag. */
export function takeNote(post: Post, player: Player, id: string): Letter | null {
  const note = post.notes.find((n) => n.id === id && n.to === player.id);
  if (!note) return null;
  post.notes.splice(post.notes.indexOf(note), 1);
  if (note.item) addTo(player.bag, note.item, 1);
  return note;
}

/** What `id` finds at the mailbox. Nobody is told what is in a note but the person it is for. */
export function mailboxOf(post: Post, members: Readonly<Record<PlayerId, Player>>, id: PlayerId): Mailbox {
  return {
    letters: post.notes.filter((n) => n.to === id).map(({ to: _to, ...letter }) => letter),
    mates: Object.values(members).filter((p) => p.id !== id).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })).map((p) => ({
      id: p.id, name: p.name, look: p.look, waiting: post.notes.some((n) => n.from === id && n.to === p.id),
    })),
  };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The post of a stored farm. Farms from before there was any have none. */
export function readPost(raw: unknown, members: Readonly<Record<PlayerId, Player>>): Post {
  const post = noPost();
  if (!isObject(raw)) return post;
  const lives = (id: unknown): id is PlayerId => typeof id === 'string' && Object.hasOwn(members, id);
  for (const n of Array.isArray(raw.notes) ? (raw.notes as unknown[]) : []) {
    if (!isObject(n) || !lives(n.from) || !lives(n.to) || typeof n.id !== 'string' || typeof n.name !== 'string' || typeof n.text !== 'string') continue;
    post.notes.push({ id: n.id, from: n.from, to: n.to, name: n.name, text: n.text, ...(typeof n.item === 'string' && isItem(n.item) && { item: n.item }) });
  }
  for (const [id, left] of Object.entries(isObject(raw.left) ? raw.left : {})) {
    if (lives(id) && Array.isArray(left)) post.left[id] = left.filter((one): one is string => typeof one === 'string');
  }
  return post;
}
