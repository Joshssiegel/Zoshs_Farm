import type { FishingEvent } from '../logic/fishing';

/** The prototype's tones, in Hz. */
function toneFor(event: FishingEvent): number | null {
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

const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];

export function createSound(isMuted: () => boolean) {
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

  const ding = (frequency: number) => {
    if (!audio || isMuted()) return;
    try {
      const oscillator = audio.createOscillator();
      const volume = audio.createGain();
      oscillator.frequency.value = frequency;
      volume.gain.setValueAtTime(0.12, audio.currentTime);
      volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.25);
      oscillator.connect(volume).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.25);
    } catch {
      // No sound is fine.
    }
  };

  return {
    play(events: readonly FishingEvent[]) {
      for (const event of events) {
        const tone = toneFor(event);
        if (tone !== null) ding(tone);
      }
    },
  };
}
