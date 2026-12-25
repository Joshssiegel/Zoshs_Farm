import { describe, expect, it } from 'vitest';
import { createFishing, dismiss, press, update } from '../src/logic/fishing';
import { novice, session } from './drive';

describe('casting', () => {
  it('starts idle and casts on a press', () => {
    expect(createFishing()).toEqual({ phase: 'idle' });
    const step = press(createFishing(), novice(), () => 0);
    expect(step.fishing.phase).toBe('casting');
    expect(step.events).toEqual([{ type: 'cast' }]);
  });
});

describe('waiting for a bite', () => {
  it('spends about half a second casting, then waits', () => {
    const s = session();
    s.press();
    s.wait(0.4);
    expect(s.fishing.phase).toBe('casting');
    s.wait(0.2);
    expect(s.fishing.phase).toBe('waiting');
  });

  it.each([
    [0, 1.5],
    [0.5, 3.0],
    [0.999, 4.497],
  ])('with random %f the bite comes after %f seconds', (roll, seconds) => {
    const s = session(() => roll);
    s.press();
    s.wait(0.5);
    s.wait(seconds - 0.1);
    expect(s.fishing.phase).toBe('waiting');
    s.wait(0.2);
    expect(s.fishing.phase).toBe('bite');
  });

  it('announces which fish is biting', () => {
    const s = session(() => 0.9);
    s.press();
    s.wait(6);
    expect(s.fishing).toMatchObject({ phase: 'bite', fishId: 'deer' });
    expect(s.events.at(-1)).toEqual({ type: 'bite', fishId: 'deer' });
  });

  it('uses the night odds when night is on', () => {
    const s = session(() => 0.7, novice(), true);
    s.press();
    s.wait(6);
    expect(s.fishing).toMatchObject({ phase: 'bite', fishId: 'deer' });
  });

  it('bites with the fish of the water it is in', () => {
    const s = session(() => 0, novice(), false, 'lake');
    s.press();
    s.wait(6);
    expect(s.fishing).toMatchObject({ phase: 'bite', fishId: 'smelt' });
  });

  it('ignores presses while casting and waiting, and has no bite timeout', () => {
    const s = session();
    s.press();
    s.press();
    s.wait(0.6);
    s.press();
    expect(s.fishing.phase).toBe('waiting');
    s.wait(60);
    expect(s.fishing.phase).toBe('bite');
  });
});

function bite(roll: number, angler = novice()) {
  const s = session(() => roll, angler);
  s.press();
  s.wait(6);
  s.events.length = 0;
  return s;
}

describe('mini-game flow', () => {
  it('starts the mini-game on a press at the bite', () => {
    const s = bite(0);
    s.press();
    expect(s.fishing).toMatchObject({ phase: 'minigame', fishId: 'puff', minigame: { mechanic: 'timing' } });
  });

  it('lands the puffer after three hits and records it', () => {
    const s = bite(0);
    s.press();
    s.press();
    s.press();
    s.press();
    expect(s.fishing).toEqual({ phase: 'caught', fishId: 'puff', count: 1, levelUp: false });
    expect(s.angler).toMatchObject({ xp: 10, caught: { puff: 1 } });
    expect(s.events).toEqual([
      { type: 'hit', hits: 1 },
      { type: 'hit', hits: 2 },
      { type: 'hit', hits: 3 },
      { type: 'landed', fishId: 'puff', levelUp: false },
    ]);
  });

  it('loses the puffer after three misses and leaves progress alone', () => {
    const s = bite(0);
    s.press();
    s.wait(0.6);
    s.press();
    s.press();
    s.press();
    expect(s.fishing).toEqual({ phase: 'escaped', fishId: 'puff' });
    expect(s.events.at(-1)).toEqual({ type: 'escaped', fishId: 'puff' });
    expect(s.angler).toEqual(novice());
  });

  it('casts again on a press after an escape', () => {
    const s = bite(0);
    s.press();
    s.wait(0.6);
    s.press();
    s.press();
    s.press();
    s.press();
    expect(s.fishing.phase).toBe('casting');
  });

  it('stays on the catch until it is dismissed', () => {
    const s = bite(0);
    for (let i = 0; i < 4; i++) s.press();
    s.press();
    s.wait(5);
    expect(s.fishing.phase).toBe('caught');
    expect(dismiss(s.fishing)).toEqual({ phase: 'idle' });
  });

  it('dismiss does nothing outside the catch', () => {
    const s = bite(0);
    expect(dismiss(s.fishing)).toBe(s.fishing);
  });
});

describe('full flow for the other fish', () => {
  it('lands the Antlerfin by holding to track the zone, levelling up at 60 XP', () => {
    const s = bite(0.9, { ...novice(), xp: 50 });
    s.press();
    for (let i = 0; i < 1800 && s.fishing.phase === 'minigame'; i++) {
      const { minigame } = s.fishing;
      if (minigame.mechanic !== 'bar') throw new Error('expected the bar');
      const { pos, vel, center } = minigame.state;
      s.wait(1 / 60, pos + vel * 0.2 < center);
    }
    expect(s.fishing).toEqual({ phase: 'caught', fishId: 'deer', count: 1, levelUp: true });
    expect(s.angler).toMatchObject({ xp: 100, caught: { deer: 1 } });
    expect(s.events).toEqual([{ type: 'landed', fishId: 'deer', levelUp: true }]);
  });

  it('loses the Antlerfin by never holding', () => {
    const s = bite(0.9);
    s.press();
    s.wait(10);
    expect(s.fishing).toEqual({ phase: 'escaped', fishId: 'deer' });
  });

  it('lands the cod by ringing every bell', () => {
    const s = bite(0.6);
    s.press();
    for (let i = 0; i < 1200 && s.fishing.phase === 'minigame'; i++) {
      const { minigame } = s.fishing;
      if (minigame.mechanic !== 'rhythm') throw new Error('expected the bells');
      const { t, notes } = minigame.state;
      if (notes.some((n) => !n.done && n.at <= t)) s.press();
      else s.wait(1 / 60);
    }
    expect(s.fishing).toEqual({ phase: 'caught', fishId: 'santa', count: 1, levelUp: false });
    expect(s.angler.xp).toBe(20);
  });

  it('loses the cod on a stray tap', () => {
    const s = bite(0.6);
    s.press();
    s.wait(0.8);
    s.press();
    expect(s.fishing).toEqual({ phase: 'escaped', fishId: 'santa' });
    expect(s.events).toEqual([{ type: 'miss' }, { type: 'escaped', fishId: 'santa' }]);
  });

  it('makes the mini-game easier at a higher level', () => {
    const s = bite(0, { ...novice(), xp: 120 });
    s.press();
    expect(s.fishing).toMatchObject({ minigame: { state: { zone: expect.closeTo(0.29, 9) } } });
  });
});

describe('a stalled frame', () => {
  it('advances at most 0.05 s', () => {
    const s = session();
    s.press();
    s.apply(update(s.fishing, s.angler, 10, false, () => 0, { water: 'pond', night: false }));
    expect(s.fishing).toEqual({ phase: 'casting', t: 0.05 });
  });
});
