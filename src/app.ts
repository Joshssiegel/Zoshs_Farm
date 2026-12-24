import { portrait } from './art/people';
import { birdImage, itemImage } from './art/things';
import { BIRDS, favouriteOf, BIRD_IDS } from './logic/birds';
import { dayNumber, isNight } from './logic/clock';
import { HOME_TIERS, TOOL_NAMES } from './logic/crafting';
import { FISH } from './logic/fish';
import { itemInfo, type Bag, type ItemId } from './logic/items';
import { FOE_NAMES, questFor, questProgress, QUESTS, type QuestDef } from './logic/quests';
import { NPCS, type NpcId } from './logic/townsfolk';
import type { Activity, Stage } from './scenes/activity';
import { startBirding } from './scenes/birdingActivity';
import { createCard } from './scenes/card';
import { startFishing } from './scenes/fishingActivity';
import { createHud } from './scenes/hud';
import { bindPresses, bindWalking, quietSurface, type Shortcut } from './scenes/input';
import type { Layout } from './scenes/layout';
import { createSound } from './scenes/sound';
import { createWorldView } from './scenes/worldView';
import { createLocalSession, myself, type Session } from './session/session';
import { addPlayer, type SaveData, type Settings } from './state/save';
import type { SaveSlot } from './state/saveSlot';
import { createDecorator } from './ui/decorate';
import { element } from './ui/dom';
import { journalPages, TABS } from './ui/journal';
import { createPanel } from './ui/panel';
import { benchPages, offerPages, shopPages, stovePages } from './ui/shops';
import { createTalk, type Choice } from './ui/talk';
import { showTitle } from './ui/title';
import { createWorldHud } from './ui/worldHud';
import { questView } from './world/act';
import { inRect, mapNodeKind, TILE, waterAt, YARD } from './world/map';
import { facing, targetFor } from './world/targets';
import { createPlayer, createWorld, type LookId, type Target, type WorldEvent } from './world/state';

/** Seconds between saves while things are happening, and when nothing much is. */
const SAVE_SOON = 1.5;
const SAVE_ANYWAY = 12;
const FADE_MS = 260;

/** Ties the world, the mini-games and the windows together. It decides what is on screen, never what the rules are. */
export function createApp(slot: SaveSlot, layout: Layout) {
  const surface = element('game');
  const fade = element('fade');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const save: SaveData = slot.claim();
  const view = createWorldView();

  let session: Session = save.me ? createLocalSession(save.world, save.me) : previewSession('pine');
  let playing = false;
  let away = false;
  let activity: Activity | null = null;
  /** Between two scenes, while the screen is dark. */
  let changing = false;
  let target: Target | null = null;
  let actHeld = false;
  let sinceSave = 0;
  let dirty = false;
  let wasBusy = false;
  let day = dayNumber(session.world.clock);

  const sound = createSound(() => save.settings, () => isNight(session.world.clock));
  const settled = () => {};
  const panel = createPanel(settled);
  const talk = createTalk(settled);
  const decorator = createDecorator(() => session, settled);
  const card = createCard();
  const walkable = () => playing && !away && !activity && !changing && !panel.open && !talk.open;

  const journal = (tab: number) => {
    if (!playing || away || talk.open) return;
    panel.show('Journal', journalPages(session, {
      settings: () => save.settings,
      change: changeSettings,
      canPlace,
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
  });

  quietSurface(surface);
  const presses = bindPresses(surface, () => activity !== null && !changing && !panel.open, () => activity?.press());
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

  const stage = (): Stage => ({ session, hud, card, sound, input: presses, reducedMotion: () => reduced.matches, leave: leaveActivity });

  function shortcut(s: Shortcut): void {
    if (!walkable()) return;
    if (s === 'act') act();
    else if (s === 'ride') session.send({ type: 'ride', on: !myself(session).riding });
    else if (s === 'decorate') {
      if (decorator.open) decorator.close();
      else if (canPlace()) decorator.start();
    } else journal(s === 'map' ? TABS.map : TABS.quests);
  }

  function act(): void {
    if (walkable() && !decorator.open) session.send({ type: 'act' });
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

  function leaveActivity(): void {
    if (!activity || changing) return;
    through(() => {
      panel.close(true);
      activity?.close();
      activity = null;
      layout.show('world');
    });
  }

  function open(t: Target): void {
    const me = myself(session);
    if (t.type === 'npc') meet(t.id);
    else if (t.type === 'sign') talk.say('Sign', null, t.text, [{ label: 'OK', act() {} }]);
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
      const until = (when: 'morning' | 'evening') => () => through(() => session.send({ type: 'sleep', until: when }));
      const choices: Choice[] = [{ label: 'Sleep till morning', act: until('morning') }];
      if (!isNight(session.world.clock)) choices.push({ label: 'Nap till evening', act: until('evening') });
      talk.say(me.map === 'house' ? 'Your bed' : 'Your tent', null, 'Blankets, a pillow, and nowhere to be.', [...choices, { label: 'Not yet', act() {} }]);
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
    const face = portrait(id === 'buddy' ? (me.look === 'pine' ? 'berry' : 'pine') : id);
    const quest = questFor(id, me.quests, questView(session.world, me));
    const visit = me.chats[id] ?? 0;
    session.send({ type: 'chat', npc: id });
    const lines = isNight(session.world.clock) && npc.nightLines ? [...npc.nightLines, ...npc.lines] : npc.lines;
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
        talk.say(npc.name, face, `${q.thanks} (You get ${rewardText(q)}.)`, [{ label: 'Lovely!', act() {} }]);
      };
      const handing = q.goals.find((g) => g.type === 'bring');
      if (handing) talk.say(npc.name, face, `Ooh, is that for me? (Give ${bagText(handing.items)}.)`, [{ label: 'Hand it over', act: finish }, ...extras, { label: 'Not yet', act() {} }]);
      else finish();
    } else {
      const reminder = quest ? ` (${quest.quest.title}: ${questProgress(quest.quest, questView(session.world, me)).map((g) => `${g.text} ${g.have}/${g.need}`).join(', ')})` : '';
      talk.say(npc.name, face, lines[visit % lines.length]! + reminder, [...extras, bye]);
    }
  }

  function hear(events: readonly WorldEvent[]): void {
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
        case 'tap':
        case 'felled': {
          view.shake(e.node);
          const [x, y] = e.node.split(',').map(Number) as [number, number];
          const kind = mapNodeKind(e.node);
          const stony = kind === 'rock' || kind === 'crystal';
          view.effects.bits(x * TILE + 8, y * TILE + (stony ? 4 : -8), stony ? ['#c9c5cf', '#a9a5b3', '#ffffff'] : kind === 'frostpine' ? ['#ffffff', '#6fb0ad'] : ['#7fc077', '#5aa364', '#f2a94f'], e.type === 'felled' ? 22 : 14);
          if (e.type === 'felled') view.effects.puff(x * TILE + 8, y * TILE + 8);
          break;
        }
        case 'bop':
          view.effects.bits(e.x, e.y - 10, ['#fff6dc', '#ffd166'], 12);
          break;
        case 'cheered':
          view.effects.puff(e.x, e.y - 8);
          view.effects.hearts(e.x, e.y - 14);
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
          fade.classList.add('snap');
          requestAnimationFrame(() => requestAnimationFrame(() => fade.classList.remove('snap')));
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
          if (e.quest === 'festival') worldHud.toast('The lanterns are lit. Come and see them at night!');
          break;
        case 'slept':
          view.effects.hearts(me.x, me.y - 30);
          break;
        case 'befriended':
          if (e.first) worldHud.toast(`${BIRDS[e.bird].name} will carry you now.`, birdImage(e.bird));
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

  /** Another tab has the farm now. */
  function stepAside(): void {
    if (away) return;
    away = true;
    walking.release();
    panel.close(true);
    talk.close();
    element('away').hidden = false;
  }

  element('takeback').addEventListener('click', () => window.location.reload());
  window.addEventListener('storage', () => {
    if (!slot.owned()) stepAside();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) store();
    else if (!slot.owned()) stepAside();
  });
  window.addEventListener('pagehide', store);

  layout.show('world');
  document.body.classList.add('titled');
  showTitle(save.me ? myself(session) : null, {
    preview: (look) => void (session = previewSession(look)),
    start(name, look) {
      if (!save.me) {
        const fresh = save.past !== null;
        addPlayer(save, name, look);
        session = createLocalSession(save.world, save.me!);
        if (fresh) worldHud.toast('Your fish came with you. They are in your bag.');
        talk.say('A new start', null, `Welcome to the valley, ${name}! This plot is yours. Follow the road east to Mistletoe Hollow and look for people with a ! over their heads. The pond is just south.`, [{ label: 'Let’s go!', act() {} }]);
      }
      playing = true;
      day = dayNumber(session.world.clock);
      dirty = true;
      document.body.classList.remove('titled');
    },
  });

  return {
    /** In the middle of something a reload would spoil. */
    get busy() {
      return changing || panel.open || talk.open || (activity !== null && !activity.idle);
    },

    update(dt: number): void {
      if (away) return;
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
      if ((actHeld || walking.acting()) && myself(session).swing === 0 && (target?.type === 'foe' || target?.type === 'node')) act();

      hear(session.tick(dt));
      activity?.update(Math.min(dt, 0.1));
      target = targetFor(session.world, myself(session));
      if (!activity) worldHud.show(session.world, myself(session), decorator.open ? null : target, canPlace() && !decorator.open);

      if (dayNumber(session.world.clock) !== day) {
        day = dayNumber(session.world.clock);
        if (playing) worldHud.toast(`Good morning! Day ${day}.`);
      }
      sinceSave += dt;
      if (sinceSave > (dirty ? SAVE_SOON : SAVE_ANYWAY)) store();
    },

    draw(ctx: CanvasRenderingContext2D, width: number, height: number, now: number, dt: number): void {
      if (activity) activity.draw(ctx, now);
      else view.draw(ctx, width, height, session.world, session.me, now, dt, playing && !decorator.open ? target : null, decorator.ghost(), reduced.matches);
    },
  };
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
