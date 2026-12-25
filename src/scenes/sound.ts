import type { BirdingEvent } from '../logic/birding';
import type { FishingEvent } from '../logic/fishing';
import type { WorldEvent } from '../world/state';

/** A note: pitch in Hz, when it starts and how long it lasts in seconds. */
type Note = readonly [hz: number, at: number, length?: number, wave?: OscillatorType, volume?: number];

/** The fishing prototype's tones. */
function fishingTone(event: FishingEvent): number | null {
  switch (event.type) {
    case 'bite':
      return 660;
    case 'hit':
      return 500 + event.hits * 120;
    case 'miss':
      return 160;
    case 'bell':
      return 1046;
    case 'landed':
      return 880;
    default:
      return null;
  }
}

/** A music box, heard as the lanterns go up. */
const FESTIVAL_TUNE: readonly Note[] = [523, 659, 784, 1046, 988, 784, 880, 659, 698, 784, 1046, 1319].map((hz, i) => [hz, 1.6 + i * 0.55, 1.5, 'sine', 0.06] as const);

const FANFARE: readonly Note[] = [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.36, 0.5]];

function worldNotes(event: WorldEvent): readonly Note[] {
  switch (event.type) {
    case 'swing':
      return [[260, 0, 0.07, 'triangle', 0.05]];
    case 'tap':
      return [[190, 0, 0.09, 'triangle']];
    case 'felled':
      return [[150, 0, 0.16, 'triangle'], [392, 0.08], [523, 0.15]];
    case 'bop':
      return [[330, 0, 0.08, 'square', 0.04]];
    case 'cheered':
      return [[523, 0, 0.12], [784, 0.08, 0.16]];
    case 'hurt':
      return [[200, 0, 0.18, 'square', 0.05], [150, 0.08, 0.2, 'square', 0.05]];
    case 'fainted':
      return [[392, 0.2], [330, 0.4], [262, 0.6, 0.5]];
    case 'healed':
      return [[587, 0], [784, 0.1]];
    case 'questDone':
      return event.quest === 'festival' ? [...FANFARE, ...FESTIVAL_TUNE] : FANFARE;
    case 'levelUp':
    case 'built':
    case 'toolsUp':
      return FANFARE;
    case 'crafted':
    case 'questStarted':
      return [[523, 0], [784, 0.12]];
    case 'placed':
      return [[294, 0, 0.1, 'triangle']];
    case 'coins':
      return [[988, 0, 0.08], [1319, 0.07, 0.16]];
    case 'moved':
      return [[220, 0, 0.1, 'triangle'], [294, 0.09, 0.12, 'triangle']];
    case 'riding':
      return event.on ? [[700, 0, 0.08], [930, 0.08, 0.08], [1175, 0.16, 0.12]] : [[930, 0, 0.08], [700, 0.08, 0.1]];
    case 'befriended':
      return [[784, 0], [988, 0.1], [1175, 0.2], [1568, 0.32, 0.5]];
    case 'gift':
    case 'hug':
      return [[659, 0, 0.12], [880, 0.1, 0.2]];
    case 'wish':
      return [[784, 0, 0.5, 'sine', 0.06], [1175, 0.18, 0.7, 'sine', 0.06], [1568, 0.4, 1, 'sine', 0.05]];
    case 'arrived':
      return [[587, 0, 0.1], [784, 0.1, 0.1], [988, 0.2, 0.2]];
    case 'said':
    case 'emote':
      return [[784, 0, 0.06]];
    case 'denied':
      return [[196, 0, 0.12, 'triangle']];
    default:
      return [];
  }
}

function birdingNotes(event: BirdingEvent): readonly Note[] {
  switch (event.type) {
    case 'wary':
      return [[880, 0, 0.07], [740, 0.08, 0.07]];
    case 'scare':
      return [[1200, 0, 0.06, 'square', 0.04], [900, 0.06, 0.06, 'square', 0.04], [1200, 0.12, 0.08, 'square', 0.04]];
    case 'fed':
      return [[660, 0, 0.08], [660, 0.25, 0.08], [660, 0.5, 0.08]];
    case 'flew':
      return [[500, 0, 0.06], [600, 0.07, 0.06], [720, 0.14, 0.06], [860, 0.21, 0.08]];
    default:
      return [];
  }
}

/** Gentle scales for the background tune, in Hz. */
const DAY_SCALE = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
const NIGHT_SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
/** Root notes, two bars each. */
const DAY_ROOTS = [130.8, 98, 110, 87.3];
const NIGHT_ROOTS = [110, 87.3, 130.8, 98];
const BEAT = 0.42;

const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];

export function createSound(settings: () => { muted: boolean; music: boolean }, isNight: () => boolean) {
  let audio: AudioContext | null = null;

  /** Browsers, iOS above all, only start audio from inside a user gesture. */
  const unlock = () => {
    try {
      if (audio?.state === 'running') return;
      audio ??= new AudioContext();
      audio.resume().catch(() => {});
    } catch {
      // No sound is fine.
    }
  };
  for (const type of UNLOCK_EVENTS) window.addEventListener(type, unlock, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio?.suspend().catch(() => {});
    else audio?.resume().catch(() => {});
  });

  const note = (hz: number, at: number, length: number, wave: OscillatorType, volume: number) => {
    if (!audio || settings().muted) return;
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = wave;
      oscillator.frequency.value = hz;
      const start = audio.currentTime + at;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + length + 0.02);
    } catch {
      // No sound is fine.
    }
  };
  const play = (notes: readonly Note[]) => {
    for (const [hz, at, length = 0.25, wave = 'sine', volume = 0.1] of notes) note(hz, at, length, wave, volume);
  };

  // The tune makes itself up a beat at a time: a slow bass, and a wandering, often silent, melody.
  let beat = 0;
  let step = 3;
  window.setInterval(() => {
    if (document.hidden || audio?.state !== 'running' || !settings().music) return;
    const night = isNight();
    const scale = night ? NIGHT_SCALE : DAY_SCALE;
    if (beat % 8 === 0) {
      const root = (night ? NIGHT_ROOTS : DAY_ROOTS)[Math.floor(beat / 8) % 4]!;
      note(root, 0, 2.8, 'triangle', 0.035);
      note(root * 1.5, 0.05, 2.6, 'sine', 0.02);
    }
    if (Math.random() < (beat % 2 === 0 ? 0.6 : 0.25) * (night ? 0.7 : 1)) {
      step = Math.max(0, Math.min(scale.length - 1, step + Math.round((Math.random() - 0.5) * 4)));
      note(scale[step]!, 0, night ? 1.6 : 1.1, 'sine', 0.032);
    }
    beat++;
  }, BEAT * 1000);

  return {
    fishing(events: readonly FishingEvent[]) {
      for (const event of events) {
        const tone = fishingTone(event);
        if (tone !== null) play([[tone, 0, 0.25, 'sine', 0.12]]);
      }
    },
    world: (events: readonly WorldEvent[]) => events.forEach((e) => play(worldNotes(e))),
    birding: (events: readonly BirdingEvent[]) => events.forEach((e) => play(birdingNotes(e))),
  };
}

export type Sound = ReturnType<typeof createSound>;
