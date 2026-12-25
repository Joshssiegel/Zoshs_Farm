import { portrait } from '../art/people';
import { itemImage } from '../art/things';
import { itemInfo, type ItemId } from '../logic/items';
import { myself, type Session } from '../session/session';
import { linkTo, showCode, type Membership } from '../state/farms';
import type { Player, PlayerId } from '../world/state';
import { button, h } from './dom';
import { row } from './journal';
import type { Page } from './panel';

/** Hands a link to the phone's share sheet, or copies it, or failing both leaves it on screen to copy. */
async function pass(link: string, title: string, copied: (text: string) => void): Promise<void> {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title, url: link });
    else {
      await navigator.clipboard.writeText(link);
      copied('Link copied.');
    }
  } catch (e) {
    // Closing the share sheet is not a failure.
    if (!(e instanceof DOMException && e.name === 'AbortError')) copied('Could not copy it. The code works too.');
  }
}

/** Sharing a farm that is still only on this device. */
export function sharePages(share: () => void): Page[] {
  return [{
    tab: 'Friends',
    render: () => [
      h('p', 'lead', 'Open your farm to friends, and anyone you send the link to can come and live here too.'),
      h('p', 'lead', 'Everyone shares the house, the yard, the trees and the time of day. Bags, coins, birds and quests stay your own.'),
      h('p', 'lead', 'This makes a copy that lives online, so friends can visit while you are away. Your farm on this device stays as it is now.'),
      h('div', 'row', button('Open my farm to friends', share, { className: 'big' })),
    ],
  }];
}

/** Who is here, and how to bring in more. */
export function friendsPages(session: Session, farm: Membership, note: (text: string) => void): Page[] {
  return [{
    tab: 'Friends',
    render: () => {
      const here = Object.values(session.world.players);
      return [
        h('p', 'lead', `${farm.farm}’s farm · ${here.length === 1 ? 'only you are here' : `${here.length} of you are here`}`),
        ...here.map((p) => row(portrait(p.look), p.name, [p.id === session.me ? 'You' : p.map === 'house' ? 'In the house' : p.abed ? 'In bed' : p.busy ? 'Busy with something' : 'Out and about'])),
        h('p', 'lead', 'Send this link to anyone you want here. They can come back whenever they like, and build and gather as you can.'),
        h('div', 'row', button('Invite someone', () => void pass(linkTo(location.href, farm.code), 'Come to our farm', note), { className: 'big' })),
        h('p', 'lead', 'Or tell them the code:'),
        h('div', 'code', showCode(farm.code)),
        row(null, 'Play as yourself elsewhere', ['A link for your own phone, computer or home screen app. Do not share it: it opens the farm as you.'], [
          button('My link', () => void pass(linkTo(location.href, farm.code, farm.key), 'My farm', note)),
        ]),
      ];
    },
  }];
}

/** Choosing something to give. */
export function givePages(session: Session, to: PlayerId, friend: Player): Page[] {
  return [{
    tab: 'Give',
    render: () => {
      const { bag, coins } = myself(session);
      const items = Object.entries(bag) as [ItemId, number][];
      const give = (item: ItemId | 'coins', count: number) => session.send({ type: 'give', to, item, count });
      return [
        h('p', 'lead', `For ${friend.name}:`),
        row(null, `${coins} coins`, [], [10, 100].filter((n) => coins >= n).map((n) => button(`Give ${n}`, () => give('coins', n)))),
        ...items.map(([id, count]) => row(itemImage(id), `${itemInfo(id).name} ×${count}`, [], [
          button('Give 1', () => give(id, 1)),
          ...(count > 1 ? [button(`All ${count}`, () => give(id, count))] : []),
        ])),
      ];
    },
  }];
}
