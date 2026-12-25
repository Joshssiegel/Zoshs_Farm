import { describe, expect, it } from 'vitest';
import { offer, resolve, updateBirding, type Birding } from '../src/logic/birding';
import { befriendChance, BIRD_IDS, BIRDS, favouriteOf, pickBird } from '../src/logic/birds';
import { FISH_IDS } from '../src/logic/fish';

/** Plays until the approach is over, holding whenever `hold` says so. */
function approach(state: Birding, bird: 'robin' | 'swan', hold: (s: Birding) => boolean, limit = 90) {
  let scares = 0;
  let seconds = 0;
  while (state.phase === 'approach' && seconds < limit) {
    const result = updateBirding(state, bird, 1 / 60, hold(state));
    scares += result.events.filter((e) => e.type === 'scare').length;
    state = result.birding;
    seconds += 1 / 60;
  }
  return { state, scares, seconds };
}

describe('approaching a bird', () => {
  it('reaches it without a scare by freezing whenever it looks up', () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const bird of ['robin', 'swan'] as const) {
        const { state, scares } = approach(offer(bird, 'puff', seed), bird, (s) => s.phase === 'approach' && s.mood !== 'watching');
        expect(state.phase).toBe('eating');
        expect(scares).toBe(0);
      }
    }
  });

  it('flies off, without eating, after three scares', () => {
    const { state, scares } = approach(offer('swan', 'puff', 3), 'swan', () => true);
    expect(state).toEqual({ phase: 'left', fish: 'puff', fed: false });
    expect(scares).toBe(3);
  });

  it('goes nowhere if you never reach out', () => {
    expect(approach(offer('robin', 'puff', 3), 'robin', () => false, 20).state).toMatchObject({ phase: 'approach', reach: 0, scares: 0 });
  });

  it('waits for the world to decide, then says how it went', () => {
    let eating: Birding = { phase: 'eating', fish: 'puff', scares: 0, t: 5, befriended: null };
    expect(updateBirding(eating, 'robin', 0.05, false).birding.phase).toBe('eating');
    eating = resolve(eating, true);
    expect(updateBirding(eating, 'robin', 0.05, false).birding.phase).toBe('befriended');
    expect(updateBirding(resolve(eating, false), 'robin', 0.05, false).birding).toMatchObject({ phase: 'left', fed: true });
  });

  it('does not wait for ever if the line to the world has dropped', () => {
    let state: Birding = { phase: 'eating', fish: 'puff', scares: 0, t: 0, befriended: null };
    for (let t = 0; t < 9; t += 0.05) state = updateBirding(state, 'robin', 0.05, false).birding;
    expect(state).toEqual({ phase: 'left', fish: 'puff', fed: null });
  });
});

describe('making friends', () => {
  it('is likeliest with the favourite fish, for every bird', () => {
    for (const bird of BIRD_IDS) {
      const best = Math.max(...FISH_IDS.map((f) => befriendChance(bird, f)));
      expect(befriendChance(bird, favouriteOf(bird))).toBe(best);
    }
  });

  it('gives every fish a bird that loves it', () => {
    expect(new Set(BIRD_IDS.map(favouriteOf))).toEqual(new Set(FISH_IDS));
  });

  it('gets harder with rarity and scares, and easier with every meal', () => {
    expect(befriendChance('robin', 'koi')).toBeGreaterThan(befriendChance('swan', 'puff'));
    expect(befriendChance('swan', 'star', 2)).toBeLessThan(befriendChance('swan', 'star'));
    expect(befriendChance('swan', 'star', 0, 3)).toBeGreaterThan(befriendChance('swan', 'star'));
    expect(befriendChance('swan', 'ginger', 3)).toBeGreaterThan(0);
  });

  it('makes rarer birds faster', () => {
    const order = ['Common', 'Uncommon', 'Rare', 'Legendary'];
    for (const a of Object.values(BIRDS)) {
      for (const b of Object.values(BIRDS)) if (order.indexOf(a.rarity) < order.indexOf(b.rarity)) expect(a.speed).toBeLessThan(b.speed);
    }
  });
});

describe('pickBird', () => {
  it('respects where and when birds are about', () => {
    for (let i = 0; i < 50; i++) {
      expect(pickBird(i / 50, 'forest', false)!.id).not.toBe('owl');
      expect(pickBird(i / 50, 'frost', false)!.id).not.toBe('swan');
    }
    expect(pickBird(0.999, 'frost', true)!.id).toBe('swan');
    expect(pickBird(0.5, 'town', true)).toBeNull();
  });
});
