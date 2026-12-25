import { portrait } from './art/people';
import { birdImage, itemImage } from './art/things';
import { BIRDS, favouriteOf, BIRD_IDS, type BirdId } from './logic/birds';
import { dayNumber, isNight, MINUTES_PER_SECOND } from './logic/clock';
import { HOME_TIERS, TOOL_NAMES } from './logic/crafting';
import { FISH } from './logic/fish';
import { itemInfo, type Bag, type ItemId } from './logic/items';
import { duskClock, DUSK_SECONDS, fallsDark, type Festival } from './logic/lanterns';
import { FOE_NAMES, questFor, questProgress, QUESTS, type QuestDef } from './logic/quests';
import { NPCS, smallTalk, type NpcId } from './logic/townsfolk';
import type { Activity, Stage } from './scenes/activity';
import { startBirding } from './scenes/birdingActivity';
import { createCard } from './scenes/card';
import { startFishing } from './scenes/fishingActivity';
import { createHud } from './scenes/hud';
import { bindPresses, bindWalking, quietSurface, type Shortcut } from './scenes/input';
import type { Layout } from './scenes/layout';
import { createSound } from './scenes/sound';
import { createWorldView } from './scenes/worldView';
import { askAbout, lineTo, shareFarm } from './session/host';
import { createOnlineSession, type OnlineOptions, type OnlineSession } from './session/online';
import { createLocalSession, myself, type Session } from './session/session';
import { createUnread } from './session/remarks';
import type { Goodbye, Remark } from './session/wire';
import { readCode, type FarmList, type Membership } from './state/farms';
import { addPlayer, type SaveData, type Settings } from './state/save';
import type { SaveSlot } from './state/saveSlot';
import { namePages } from './ui/birds';
import { createDecorator } from './ui/decorate';
import { createChatter } from './ui/chatter';
import { element, setText } from './ui/dom';
import { friendsPages, givePages, sharePages } from './ui/friends';
import { createGreeter } from './ui/greet';
import { journalPages, TABS } from './ui/journal';
import { createMail } from './ui/mail';
import { createPanel } from './ui/panel';
import { benchPages, offerPages, shopPages, stovePages } from './ui/shops';
import { createTags } from './ui/tags';
import { createTalk, type Choice } from './ui/talk';
import { createTitle } from './ui/title';
import { createWorldHud } from './ui/worldHud';
import { questView } from './world/act';
import { biomeAt, inRect, mapNodeKind, TILE, waterAt, YARD } from './world/map';
import { lanternsOwed, lightingTime } from './world/festival';
import { facing, targetFor } from './world/targets';
import { birdName, buddyLook, createPlayer, createWorld, type LookId, type Player, type PlayerId, type Target, type World, type WorldEvent } from './world/state';

/** Seconds between saves while things are happening, and when nothing much is. */
const SAVE_SOON = 1.5;
const SAVE_ANYWAY = 12;
const FADE_MS = 260;
/** How long a shared farm waits for someone who has put the game away, or the phone down. */
const REST_AFTER_MS = 20_000;
const DOZE_AFTER_MS = 15 * 60_000;

const GOODBYES: Record<Goodbye, [title: string, text: string]> = {
  elsewhere: ['You are playing somewhere else', 'Your farmer is on another screen, so this one is having a rest.'],
  full: ['The farm is full', 'There is no room for one more just now. Try again in a while.'],
  unknown: ['The farm does not know you', 'Ask for a new invitation.'],
  old: ['There is a newer version', 'Load the game again to get it.'],
  broken: ['The line got tangled', 'Load the game again to go back.'],
};

/** Ties the world, the mini-games and the windows together. It decides what is on screen, never what the rules are. */
export function createApp(slot: SaveSlot, layout: Layout, farms: FarmList) {
  const surface = element('game');
  const fade = element('fade');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const save: SaveData = slot.claim();
  const view = createWorldView();

  let session: Session = save.me ? createLocalSession(save.world, save.me) : previewSession('pine');
  /** The shared farm being played, or being travelled to. */
  let online: OnlineSession | null = null;
  let farm: Membership | null = null;
  /** What friends said that has not been on this screen, and the list it was last counted from. */
  let unread = createUnread();
  let counted: readonly Remark[] | null = null;
  let dozing = false;
  let touchedAt = Date.now();
  let playing = false;
  let away = false;
  let activity: Activity | null = null;
  /** Between two scenes, while the screen is dark. */
  let changing = false;
  let target: Target | null = null;
  let actHeld = false;
  /** The button has been held down since there was a grump to bop. */
  let bopping = false;
  let sinceSave = 0;
  let dirty = false;
  let wasBusy = false;
  let day = dayNumber(session.world.clock);
  /** The clock as it was a frame ago, and the evening falling for a festival, `t` seconds in. */
  let clockWas = session.world.clock;
  let dusk: { before: number; t: number } | null = null;
  /** The festival this phone has been told of: over the pond, and out in the world. */
  let whispered: number | null = null;
  let announced: Festival | null = null;

  const sound = createSound(() => save.settings, () => isNight(session.world.clock));
  const settled = () => {};
  const panel = createPanel(settled);
  const talk = createTalk(settled);
  const decorator = createDecorator(() => session, settled);
  const card = createCard();
  const tags = createTags(layout.toScreen);
  const chatter = createChatter();
  const greeter = createGreeter({
    emote: (emote) => session.send({ type: 'emote', emote }),
    say: (text) => session.send({ type: 'say', text }),
  });
  const mail = createMail(panel, () => session, {
    toast: (text) => worldHud.toast(text),
    empty: () => talk.say('Mailbox', null, 'Nothing in here just now. On a farm you share, you can leave each other notes.', [{ label: 'OK', act() {} }]),
  });
  const walkable = () => playing && !away && !activity && !changing && !panel.open && !talk.open && !greeter.open;

  const journal = (tab: number) => {
    if (!playing || away || talk.open) return;
    panel.show('Journal', journalPages(session, {
      settings: () => save.settings,
      shared: () => farm !== null,
      change: changeSettings,
      canPlace,
      choose: takeAlong,
      nameBird: (bird) => nameBird(bird),
      place(item) {
        panel.close();
        decorator.start(item);
      },
    }), tab);
  };
  const hud = createHud({
    mute: () => changeSettings({ muted: !save.settings.muted }),
    fish: () => journal(TABS.fish),
    leave: () => leaveActivity(),
    chat: () => {
      if (activity && !changing && !panel.open) openChat();
    },
    shared: () => farm !== null,
  });
  const worldHud = createWorldHud({
    act(down) {
      actHeld = down;
      if (down) act();
    },
    ride: () => shortcut('ride'),
    journal: () => shortcut('journal'),
    map: () => shortcut('map'),
    decorate: () => shortcut('decorate'),
    friends: () => shortcut('friends'),
    chat: () => shortcut('chat'),
  });

  quietSurface(surface);
  const presses = bindPresses(surface, () => activity !== null && !changing && !panel.open && !greeter.open, () => activity?.press());
  const walking = bindWalking(surface, element('stick'), walkable, {
    tap(x, y) {
      if (!decorator.open) act();
      else {
        const at = layout.toGrid(x, y);
        decorator.tap(at.x + view.camera.x, at.y + view.camera.y);
      }
    },
    hover(x, y) {
      if (!decorator.open) return;
      const at = layout.toGrid(x, y);
      decorator.hover(at.x + view.camera.x, at.y + view.camera.y);
    },
    shortcut,
  });

  const stage = (): Stage => ({ session, hud, card, sound, input: presses, reducedMotion: () => reduced.matches, leave: () => leaveActivity(), welcome: (bird) => leaveActivity(() => nameBird(bird, true)) });

  function shortcut(s: Shortcut): void {
    if (!walkable()) return;
    if (s === 'act') act();
    else if (s === 'ride') session.send({ type: 'ride', on: !myself(session).riding });
    else if (s === 'decorate') {
      if (decorator.open) decorator.close();
      else if (canPlace()) decorator.start();
    } else if (s === 'friends') friends();
    else if (s === 'chat') {
      openChat();
    } else journal(s === 'map' ? TABS.map : TABS.quests);
  }

  function openChat(): void {
    if (!farm || !online) return;
    greeter.show(online.said, online.me, unread.missed(online.said, online.me));
    unread.catchUp(online.said);
    counted = null;
  }

  /** Whether something said by `who` can be read as it is said: over their head, or over the pond. */
  function onScreen(who: Player | undefined): boolean {
    if (greeter.open) return true;
    if (panel.open || changing || !who) return false;
    // In the middle of landing a fish or holding out a hand, nobody is reading.
    if (activity) return hud.canChat;
    const at = layout.toScreen(who.x - view.camera.x, who.y - view.camera.y);
    return who.map === myself(session).map && at.x > 0 && at.y > 60 && at.x < window.innerWidth && at.y < window.innerHeight;
  }

  /** Keeps the number on the chat buttons right, and remembers what has been read. */
  function countMissed(): void {
    if (!farm || !online || online.said === counted) return;
    if (greeter.open && counted !== null) {
      greeter.show(online.said, online.me, []);
      unread.catchUp(online.said);
    }
    counted = online.said;
    const missed = unread.missed(counted, online.me).length;
    if (missed === 0) unread.catchUp(counted);
    for (const id of ['chat', 'closechat']) {
      const b = element(id);
      if (missed > 0) b.dataset.missed = missed > 9 ? '9+' : String(missed);
      else delete b.dataset.missed;
      b.setAttribute('aria-label', missed > 0 ? `Say something, ${missed} missed` : 'Say something');
    }
    if (unread.read === (farm.read ?? 0)) return;
    farm = { ...farm, read: unread.read };
    farms.add(farm);
  }

  function friends(): void {
    if (farm) panel.show('Friends', friendsPages(session, farm, (text) => worldHud.toast(text)));
    else panel.show('Friends', sharePages(() => void openToFriends()));
  }

  let sharing = false;
  /** Puts a copy of this farm online and moves into it. */
  async function openToFriends(): Promise<void> {
    if (sharing) return;
    sharing = true;
    const made = await shareFarm(save);
    sharing = false;
    if (!made) {
      worldHud.toast('Could not reach the internet. Your farm is fine; try again later.');
      panel.close();
      return;
    }
    const mine: Membership = { ...made, farm: myself(session).name };
    farms.add(mine);
    panel.close();
    store();
    playing = false;
    document.body.classList.add('titled');
    travel(made.code, { key: made.key }, () => friends());
  }

  /** Goes to a shared farm. The title card covers the wait. */
  function travel(code: string, hello: OnlineOptions['hello'], arrived: () => void = () => {}): void {
    title.wait('Walking over...', () => {
      online?.close();
      online = null;
      title.home();
    });
    online?.close();
    const going = createOnlineSession({
      connect: lineTo(code),
      hello,
      joined(info) {
        farm = { ...farms.find(code), code, ...info };
        unread = createUnread(farm.read);
        counted = null;
        farms.add(farm);
        history.replaceState(null, '', location.pathname + location.search);
        session = going;
        begin();
        arrived();
      },
      ended(why) {
        if (why === 'unknown') farms.forget(code);
        const [heading, text] = GOODBYES[why];
        if (session === going) stepAside(heading, text);
        else {
          online = null;
          title.home(`${heading}. ${text}`);
        }
      },
    });
    online = going;
  }

  /** Off the title card and into the world. */
  function begin(): void {
    title.hide();
    playing = true;
    touchedAt = Date.now();
    day = dayNumber(session.world.clock);
    dirty = true;
    document.body.classList.remove('titled');
  }

  function takeAlong(bird: BirdId): void {
    session.send({ type: 'companion', bird });
    worldHud.toast(`${birdName(myself(session), bird)} is with you now.`, birdImage(bird));
  }

  /** Asks for a name. A bird that is new also gets to come along, if there is another that would have to stay. */
  function nameBird(bird: BirdId, fresh = false): void {
    panel.show(fresh ? 'A new friend!' : 'Name your bird', namePages(myself(session), bird, fresh, (name, along) => {
      session.send({ type: 'nameBird', bird, name });
      panel.close();
      if (along) takeAlong(bird);
    }));
  }

  /** One of the birds at home, yours or a friend's. */
  function pet(owner: PlayerId, bird: BirdId): void {
    const whose = session.world.players[owner];
    if (!whose) return;
    const me = myself(session);
    const name = birdName(whose, bird);
    const asleep = view.pet(me, owner, bird);
    if (owner !== me.id) {
      talk.say(name, birdImage(bird), `${whose.name}’s ${BIRDS[bird].name}. It ${asleep ? 'sighs happily and sleeps on' : 'leans into your hand'}.`, [{ label: 'Bye!', act() {} }]);
      return;
    }
    const now = me.companion ? ` ${birdName(me, me.companion)} would stay here.` : '';
    talk.say(name, birdImage(bird), `${me.birdNames[bird] ? `Your ${BIRDS[bird].name}` : 'It'} is ${asleep ? 'fast asleep' : 'happy to see you'}. Rides at ${BIRDS[bird].speed}x speed.${now}`, [
      { label: 'Come with me', act: () => takeAlong(bird) },
      { label: 'Name', act: () => nameBird(bird) },
      { label: 'Bye!', act() {} },
    ]);
  }

  /** A friend is standing right there. */
  function greet(id: PlayerId): void {
    const friend = session.world.players[id];
    if (!friend) return;
    talk.say(friend.name, portrait(friend.look), friend.busy ? 'Looks busy, but has time for you.' : 'Right here beside you.', [
      { label: 'Hug', act: () => session.send({ type: 'hug', to: id }) },
      { label: 'Give', act: () => panel.show('Give', givePages(session, id, friend)) },
      { label: 'Wave', act: () => session.send({ type: 'emote', emote: 'wave' }) },
      { label: 'Bye!', act() {} },
    ]);
  }

  function act(): void {
    if (!walkable() || decorator.open) return;
    // Sitting down ends the walk to the seat, or the thumb still on the stick would get you up again.
    if (target?.type === 'seat') walking.release();
    if (target?.type === 'friend') pet(target.owner, target.kind);
    else session.send({ type: 'act' });
  }

  function canPlace(): boolean {
    const me = myself(session);
    return me.map === 'house' || inRect(YARD, Math.floor(me.x / TILE), Math.floor((me.y - 1) / TILE));
  }

  function changeSettings(settings: Partial<Settings>): void {
    Object.assign(save.settings, settings);
    hud.showMuted(save.settings.muted);
    panel.refresh();
    dirty = true;
  }

  function blink(): void {
    fade.classList.add('snap');
    requestAnimationFrame(() => requestAnimationFrame(() => fade.classList.remove('snap')));
  }

  /** Darkens the screen, runs `swap` unseen, and lightens again. */
  function through(swap: () => void): void {
    if (changing) return;
    changing = true;
    walking.release();
    actHeld = false;
    fade.classList.add('on');
    window.setTimeout(() => {
      swap();
      changing = false;
      fade.classList.remove('on');
    }, FADE_MS);
  }

  function openActivity(start: () => Activity): void {
    through(() => {
      decorator.close();
      view.effects.clear();
      layout.show('close');
      hud.showMuted(save.settings.muted);
      activity = start();
    });
  }

  function leaveActivity(then: () => void = () => {}): void {
    if (!activity || changing) return;
    through(() => {
      panel.close(true);
      greeter.close();
      chatter.clear();
      activity?.close();
      activity = null;
      layout.show('world');
      then();
    });
  }

  function open(t: Target): void {
    const me = myself(session);
    if (t.type === 'npc') meet(t.id);
    else if (t.type === 'player') greet(t.id);
    else if (t.type === 'sign') talk.say('Sign', null, t.text, [{ label: 'OK', act() {} }]);
    else if (t.type === 'mailbox') mail.open();
    else if (t.type === 'bench') panel.show('Workbench', benchPages(session));
    else if (t.type === 'stove') panel.show('Stove', stovePages(session));
    else if (t.type === 'water') fishHere();
    else if (t.type === 'bird') {
      openActivity(() => startBirding(stage(), t.id, t.kind, (kind, choose, cancel) => {
        panel.show('Offer a fish', offerPages(session, kind, (fish) => {
          panel.close(true);
          choose(fish);
        }), 0, cancel);
      }));
    } else if (t.type === 'bed') {
      const others = Object.keys(session.world.players).length > 1;
      const until = (when: 'morning' | 'evening') => () => {
        const sleep = () => session.send({ type: 'sleep', until: when });
        if (others) sleep();
        else through(sleep);
      };
      const choices: Choice[] = [{ label: 'Sleep till morning', act: until('morning') }];
      if (!isNight(session.world.clock)) choices.push({ label: 'Nap till evening', act: until('evening') });
      talk.say(me.map === 'house' ? 'Your bed' : 'Your tent', null, others ? 'Time skips ahead once everyone here is tucked in.' : 'Blankets, a pillow, and nowhere to be.', [...choices, { label: 'Not yet', act() {} }]);
    }
  }

  function fishHere(): void {
    const me = myself(session);
    const ahead = facing(me);
    const water = waterAt(Math.floor((me.x + ahead.x * 14) / TILE), Math.floor((me.y + ahead.y * 14) / TILE));
    openActivity(() => startFishing(stage(), water));
  }

  /** A chat: a favour if they have one, otherwise small talk, with their shop always to hand. */
  function meet(id: NpcId): void {
    const me = myself(session);
    const npc = NPCS[id];
    const face = portrait(id === 'buddy' ? buddyLook(session.world) : id);
    const quest = questFor(id, me.quests, questView(session.world, me));
    const visit = me.chats[id] ?? 0;
    session.send({ type: 'chat', npc: id });
    const lines = smallTalk(id, isNight(session.world.clock), session.world.festival);
    const bye: Choice = { label: 'Bye!', act() {} };
    const extras: Choice[] = [];
    if (npc.shop) extras.push({ label: npc.shop.upgradesTools ? 'Forge & shop' : 'Shop', act: () => panel.show(npc.name, shopPages(session, id)) });
    if (id === 'buddy') extras.push({ label: 'Go fishing', act: fishHere });
    if (id === 'wren') extras.push({ label: 'Bird tips', act: () => talk.say(npc.name, face, birdTip(visit), [{ label: 'Thanks!', act() {} }]) });

    if (quest?.status === 'offer') {
      talk.say(npc.name, face, quest.quest.ask, [{ label: 'Happy to help', act: () => session.send({ type: 'acceptQuest', quest: quest.quest.id }) }, ...extras, { label: 'Maybe later', act() {} }]);
    } else if (quest?.status === 'ready') {
      const { quest: q } = quest;
      const finish = () => {
        session.send({ type: 'finishQuest', quest: q.id });
        // The festival's last words stand alone. What you get for it is a toast.
        talk.say(npc.name, face, q.id === 'festival' ? q.thanks : `${q.thanks} (You get ${rewardText(q)}.)`, [{ label: 'Lovely!', act() {} }]);
      };
      const handing = q.goals.find((g) => g.type === 'bring');
      if (handing) talk.say(npc.name, face, `Ooh, is that for me? (Give ${bagText(handing.items)}.)`, [{ label: 'Hand it over', act: finish }, ...extras, { label: 'Not yet', act() {} }]);
      else if (q.id === 'festival') askToLight(finish);
      else finish();
    } else if (id === 'maple' && lanternsOwed(session.world)) {
      askToLight(() => {
        session.send({ type: 'lightLanterns' });
        talk.say(npc.name, face, 'Look up. Look at it all.', [{ label: 'Lovely!', act() {} }]);
      });
    } else {
      const reminder = quest ? ` (${quest.quest.title}: ${questProgress(quest.quest, questView(session.world, me)).map((g) => `${g.text} ${g.have}/${g.need}`).join(', ')})` : '';
      talk.say(npc.name, face, lines[visit % lines.length]! + reminder, [...extras, bye]);
    }
  }

  /** Mayor Maple lights nothing without asking, as it changes the time of day for everyone. */
  function askToLight(light: () => void): void {
    const { world } = session;
    const evening = lightingTime(world) !== world.clock ? ' Evening will come for the whole valley.' : '';
    talk.say(NPCS.maple.name, portrait('maple'), `Everything is ready. Shall we light the lanterns?${evening} Fetch anyone you want beside you.`, [
      { label: 'Light the lanterns', act: light },
      { label: 'Not just yet', act() {} },
    ]);
  }

  /** Asks people over to the Lantern Festival, whatever they were doing when it began. */
  function inviteToFestival(): void {
    if (!playing || changing) return;
    const { lanterns, clock } = session.world;
    const left = lanterns ? (lanterns.until - clock) / MINUTES_PER_SECOND : 0;
    if (announced && left <= 0) {
      announced = null;
      if (!activity) worldHud.toast('Any night you like, let a lantern go at the big tree.');
    }
    if (!lanterns || left <= 0) return;
    if (activity) {
      if (whispered === lanterns.until) return;
      whispered = lanterns.until;
      chatter.note('The Lantern Festival', 'is on in the square. No hurry, it goes on a while.');
    } else if (announced?.until !== lanterns.until && !talk.open && !panel.open) {
      announced = lanterns;
      const me = myself(session);
      const there = me.map === 'valley' && biomeAt(me.x / TILE, me.y / TILE) === 'town';
      worldHud.toast(there ? 'The Lantern Festival is on. Look up!' : 'The Lantern Festival is on! Come to the town square.');
    }
  }

  /** The world as it looks. Its clock has already moved on while evening is falling. */
  function shownWorld(): World {
    const { world } = session;
    return dusk ? { ...world, clock: duskClock(dusk.before, world.clock, dusk.t / DUSK_SECONDS) } : world;
  }

  const nameOf = (id: PlayerId) => session.world.players[id]?.name ?? 'Someone';

  /** What a blow does to a tree or a rock, whoever strikes it. */
  function chip(node: string, felled: boolean): void {
    view.shake(node);
    const [x, y] = node.split(',').map(Number) as [number, number];
    const kind = mapNodeKind(node);
    const stony = kind === 'rock' || kind === 'crystal';
    view.effects.bits(x * TILE + 8, y * TILE + (stony ? 4 : -8), stony ? ['#c9c5cf', '#a9a5b3', '#ffffff'] : kind === 'frostpine' ? ['#ffffff', '#6fb0ad'] : ['#7fc077', '#5aa364', '#f2a94f'], felled ? 22 : 14);
    if (felled) view.effects.puff(x * TILE + 8, y * TILE + 8);
  }

  /** The parts of the news that look the same whoever they happened to. */
  function witness(e: WorldEvent): void {
    const who = session.world.players[e.player];
    const outside = !activity && myself(session).map === 'valley';
    const near = who !== undefined && who.map === myself(session).map && !activity;
    if ((e.type === 'tap' || e.type === 'felled') && outside) chip(e.node, e.type === 'felled');
    else if (e.type === 'bop' && outside) view.effects.bits(e.x, e.y - 10, ['#fff6dc', '#ffd166'], 12);
    else if (e.type === 'cheered' && outside) view.cheer(session.world, e.kind, e.x, e.y, who?.x ?? e.x);
    else if (e.type === 'emote') {
      if (activity) chatter.emote(nameOf(e.player), e.emote, e.player === session.me);
      else view.emote(e.player, e.emote);
    } else if (e.type === 'said') {
      if (e.at !== undefined && onScreen(who)) unread.saw(e.at);
      if (activity) chatter.say(nameOf(e.player), e.text, e.player === session.me);
      else tags.say(e.player, e.text);
    }
    else if (e.type === 'wish') view.wish(e);
    else if (e.type === 'lanternsLit') {
      if (fallsDark(clockWas, session.world.clock)) dusk = { before: clockWas, t: 0 };
    } else if (e.type === 'hug') {
      const friend = session.world.players[e.with];
      if (near && friend) view.hug(who, friend);
      else if (activity && e.player === session.me) chatter.hug(nameOf(e.with));
    } else if (e.type === 'slept' && near) view.effects.hearts(who.x, who.y - 30);
  }

  /** What friends are up to. */
  function overhear(e: WorldEvent): void {
    if (e.type === 'arrived') worldHud.toast(`${e.name} is here!`);
    else if (e.type === 'left') worldHud.toast(`${e.name} went home.`);
    else if (e.type === 'abed') worldHud.toast(`${nameOf(e.player)} is in bed. Sleep too, and it will be ${e.until}.`);
    else if (e.type === 'built') worldHud.toast(`${nameOf(e.player)} built the ${HOME_TIERS[e.tier]!.name.toLowerCase()}!`);
    else if (e.type === 'befriended' && e.first) worldHud.toast(`${nameOf(e.player)} befriended the ${BIRDS[e.bird].name}!`, birdImage(e.bird));
    else if (e.type === 'lanternsLit') worldHud.toast(`${nameOf(e.player)} lit the festival lanterns!`);
    else if (e.type === 'wish') {
      if (activity || !onScreen(session.world.players[e.player])) return;
    } else if (e.type !== 'said' && e.type !== 'emote') return;
    sound.world([e]);
    panel.refresh();
  }

  function hear(events: readonly WorldEvent[]): void {
    for (const e of events) {
      witness(e);
      if (e.player !== session.me) overhear(e);
    }
    const mine = events.filter((e) => e.player === session.me);
    if (mine.length === 0) return;
    sound.world(mine);
    const me = myself(session);
    for (const e of mine) {
      if (e.type !== 'swing' && e.type !== 'open' && e.type !== 'denied') dirty = true;
      switch (e.type) {
        case 'open':
          open(e.target);
          break;
        case 'gain':
          if (activity || panel.open || talk.open) break;
          view.effects.gain(me.x, me.y - 34, e.item, e.count);
          break;
        case 'cheered':
          if (e.kind === 'bigGrump') worldHud.toast(`The ${FOE_NAMES[e.kind]} actually smiled!`);
          break;
        case 'healed':
          worldHud.toast(`Yum! +${e.hearts} hearts`);
          break;
        case 'fainted':
          worldHud.toast('You got worn out and woke up at home. Nothing lost!');
          view.effects.clear();
          break;
        case 'levelUp':
          worldHud.toast(`Level ${e.level}!`);
          break;
        case 'moved':
          decorator.close();
          view.effects.clear();
          blink();
          break;
        case 'built':
          panel.close();
          view.effects.puff(me.x, me.y - 20);
          view.effects.hearts(me.x, me.y - 40);
          worldHud.toast(`${HOME_TIERS[e.tier]!.name} built! Go in and look around.`);
          break;
        case 'crafted':
          worldHud.toast(`Made: ${itemInfo(e.item).name}`, itemImage(e.item));
          break;
        case 'toolsUp':
          worldHud.toast(`${TOOL_NAMES[e.level]}! Swish.`);
          break;
        case 'questStarted':
          worldHud.toast(`New quest: ${QUESTS[e.quest].title}`);
          break;
        case 'questDone':
          worldHud.toast(`Quest done: ${QUESTS[e.quest].title}`);
          if (e.quest === 'festival') worldHud.toast(`You got ${rewardText(QUESTS[e.quest])}.`);
          break;
        case 'abed':
          worldHud.toast(`Tucked in. It will be ${e.until} once everyone is.`);
          break;
        case 'slept':
          blink();
          break;
        case 'gave':
          worldHud.toast(`You gave ${nameOf(e.to)} ${gift(e.item, e.count)}.`);
          break;
        case 'gift':
          worldHud.toast(`${nameOf(e.from)} gave you ${gift(e.item, e.count)}!`, e.item === 'coins' ? null : itemImage(e.item));
          break;
        case 'noteLeft':
        case 'noteRefused':
          mail.hear(e);
          break;
        case 'denied':
          worldHud.toast(e.reason);
          break;
        default:
      }
    }
    activity?.hear(mine);
    panel.refresh();
    decorator.refresh();
  }

  function store(): void {
    if (!playing || away) return;
    sinceSave = 0;
    dirty = false;
    if (!slot.write(save) && !slot.owned()) stepAside();
  }

  /** Something else has the farm now, or nobody is looking. */
  function stepAside(heading = 'The farm is open somewhere else', text = 'It is being played in another tab, so this one is having a rest.', back = 'Play here instead'): void {
    if (away) return;
    if (online && !dozing) online.close();
    greeter.close();
    setText(element('awaytitle'), heading);
    setText(element('awaytext'), text);
    setText(element('takeback'), back);
    away = true;
    walking.release();
    panel.close(true);
    talk.close();
    element('away').hidden = false;
  }

  element('takeback').addEventListener('click', () => {
    if (!dozing) {
      window.location.reload();
      return;
    }
    dozing = away = false;
    touchedAt = Date.now();
    element('away').hidden = true;
    online?.wake();
  });
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => void (touchedAt = Date.now()), { capture: true });
  // A link to a farm, opened while the game is already open here.
  window.addEventListener('hashchange', () => {
    if (readCode(location.hash)) window.location.reload();
  });
  let resting = 0;
  window.addEventListener('storage', () => {
    if (!slot.owned()) stepAside();
  });
  document.addEventListener('visibilitychange', () => {
    window.clearTimeout(resting);
    if (document.hidden) {
      store();
      resting = window.setTimeout(() => online?.rest(), REST_AFTER_MS);
      return;
    }
    if (!slot.owned()) stepAside();
    else if (!dozing) online?.wake();
  });
  window.addEventListener('pagehide', store);

  layout.show('world');
  document.body.classList.add('titled');
  const title = createTitle({
    solo: save.me ? myself(session) : null,
    farms: () => farms.all(),
    preview: (look) => {
      if (!save.me) session = previewSession(look);
    },
    start(name, look) {
      if (!save.me) {
        const fresh = save.past !== null;
        addPlayer(save, name, look);
        session = createLocalSession(save.world, save.me!);
        if (fresh) worldHud.toast('Your fish came with you. They are in your bag.');
        talk.say('A new start', null, `Welcome to the valley, ${name}! This plot is yours. Follow the road east to Mistletoe Hollow and look for people with a ! over their heads. The pond is just south.`, [{ label: 'Let’s go!', act() {} }]);
      }
      begin();
    },
    visit: (to) => travel(to.code, { key: to.key }),
    join: (code, name, look) => travel(code, { name, look }, () => {
      talk.say('A new neighbour', null, `Welcome to ${farm!.farm}’s farm, ${name}! The house and yard belong to everyone here. Follow the road east to Mistletoe Hollow and look for people with a ! over their heads. The pond is just south.`, [{ label: 'Let’s go!', act() {} }]);
    }),
    adopt,
    ask: askAbout,
  });

  /** A link for one of your own devices: remembers the farm, then offers to go there. */
  function adopt(code: string, key: string): void {
    void askAbout(code).then((found) => {
      if (found && found !== 'missing') farms.add({ ...farms.find(code), code, key, farm: found.farm });
      title.home(found === null ? 'Could not reach the farm. Are you online?' : found === 'missing' ? 'There is no farm with that code.' : '');
    });
  }

  const link = readCode(location.hash);
  if (link?.key) {
    history.replaceState(null, '', location.pathname + location.search);
    adopt(link.code, link.key);
    title.home();
  } else if (link) title.invited(link.code);
  else title.home();

  return {
    /** In the middle of something a reload would spoil. */
    get busy() {
      return changing || panel.open || talk.open || greeter.open || (activity !== null && !activity.idle);
    },

    update(dt: number): void {
      if (away) return;
      // On the way to a shared farm, the title card is still up.
      if (online && session !== online) online.tick(dt);
      if (online && playing && Date.now() - touchedAt > DOZE_AFTER_MS) {
        dozing = true;
        stepAside('You dozed off', 'The farm is still here whenever you are.', 'Wake up');
        online.rest();
        return;
      }
      const line = element('line');
      line.hidden = !(playing && online?.state === 'lost');
      setText(line, 'Finding the way back...');
      const busy = !walkable();
      if (busy !== wasBusy) {
        wasBusy = busy;
        session.send({ type: 'busy', on: busy });
        if (busy) actHeld = false;
      }
      const { x, y } = walking.direction();
      const { steer } = myself(session);
      if (x !== steer.x || y !== steer.y) session.send({ type: 'steer', x, y });
      // Held down, the button keeps swinging, but never opens or enters anything twice.
      const held = actHeld || walking.acting();
      if (!held) bopping = false;
      else if (target?.type === 'foe') bopping = true;
      // Nor does cheering up a grump run on into the tree behind it.
      if (held && myself(session).swing === 0 && (target?.type === 'foe' || (target?.type === 'node' && !bopping))) act();

      hear(session.tick(dt));
      clockWas = session.world.clock;
      if (dusk && (dusk.t += dt) >= DUSK_SECONDS) dusk = null;
      inviteToFestival();
      countMissed();
      activity?.update(Math.min(dt, 0.1));
      target = targetFor(session.world, myself(session)) ?? (playing ? view.friendNear(myself(session)) : null);
      if (!activity) worldHud.show(shownWorld(), myself(session), decorator.open ? null : target, canPlace() && !decorator.open, farm !== null);

      if (dayNumber(session.world.clock) !== day) {
        day = dayNumber(session.world.clock);
        if (playing) worldHud.toast(`Good morning! Day ${day}.`);
      }
      sinceSave += dt;
      if (sinceSave > (dirty ? SAVE_SOON : SAVE_ANYWAY)) store();
    },

    draw(ctx: CanvasRenderingContext2D, width: number, height: number, now: number, dt: number): void {
      if (activity) activity.draw(ctx, now);
      else view.draw(ctx, width, height, shownWorld(), session.me, now, dt, playing && !decorator.open ? target : null, decorator.ghost(), reduced.matches);
      if (!activity) tags.show(session.world, session.me, view.camera, dt);
    },
  };
}

/** "3 Wood", or "20 coins". */
function gift(item: ItemId | 'coins', count: number): string {
  return item === 'coins' ? `${count} coins` : `${count} ${itemInfo(item).name}`;
}

/** A farm to look at behind the title, before there is a player. */
function previewSession(look: LookId): Session {
  const world = createWorld(1);
  world.players.p1 = createPlayer('p1', '', look);
  return createLocalSession(world, 'p1');
}

function bagText(items: Bag): string {
  return (Object.entries(items) as [ItemId, number][]).map(([id, n]) => `${n} ${itemInfo(id).name}`).join(' and ');
}

function rewardText(quest: QuestDef): string {
  const { coins, items } = quest.reward;
  const things = Object.keys(items).length > 0 ? bagText(items) : '';
  return [coins > 0 ? `${coins} coins` : '', things].filter(Boolean).join(' and ');
}

function birdTip(visit: number): string {
  const id = BIRD_IDS[visit % BIRD_IDS.length]!;
  const bird = BIRDS[id];
  const time = bird.active === 'any' ? '' : bird.active === 'night' ? ' after dark' : ' in daylight';
  return `The ${bird.name}? Look in the ${bird.biomes.join(' or the ')}${time}. It cannot resist a ${FISH[favouriteOf(id)].name}.`;
}
