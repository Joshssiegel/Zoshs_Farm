import type { Paint } from '../scenes/pixels';
import type { NpcId } from '../logic/townsfolk';
import type { Dir, LookId } from '../world/state';
import { cached, dark, flipped, light, makeSprite, type Sprite } from './sprite';

/** How someone dresses. The two farmers match the two anglers on the dock. */
export interface Look {
  skin: string;
  hair: string;
  hairStyle: 'short' | 'long' | 'bun' | 'none';
  hat: { style: 'beanie' | 'flat' | 'straw' | 'top' | 'hood'; color: string; band?: string } | null;
  coat: string;
  trim: string;
  scarf: string | null;
  legs: string;
  boots: string;
  mitts: string;
  beard?: string;
  apron?: string;
  glasses?: boolean;
  small?: boolean;
}

const BASE = { skin: '#f6c9a4', legs: '#4a4e78', boots: '#6b4226', mitts: '#fff1d6', trim: '#fff1d6' };

export const LOOKS: Readonly<Record<LookId | Exclude<NpcId, 'buddy'>, Look>> = {
  berry: { ...BASE, hair: '#8a4627', hairStyle: 'long', hat: { style: 'beanie', color: '#ffd166' }, coat: '#e8647c', scarf: '#63c2b2', mitts: '#63c2b2' },
  pine: { ...BASE, hair: '#43291d', hairStyle: 'short', hat: { style: 'beanie', color: '#8ecae6' }, coat: '#46a36b', scarf: '#d9443f', mitts: '#3d5a80' },
  plum: { ...BASE, skin: '#8f5f43', hair: '#2b2130', hairStyle: 'bun', hat: null, coat: '#8a62b8', scarf: '#ffd166', mitts: '#ffd166' },
  honey: { ...BASE, skin: '#d99e74', hair: '#3b2a26', hairStyle: 'short', hat: { style: 'flat', color: '#b5533c' }, coat: '#e6a23c', scarf: '#3d7ea6', mitts: '#7a3b52' },
  moss: { ...BASE, skin: '#b97f58', hair: '#c46a2e', hairStyle: 'long', hat: { style: 'straw', color: '#e8c56e', band: '#d9443f' }, coat: '#5f8f4e', scarf: '#f7d08a', mitts: '#fff1d6' },
  sky: { ...BASE, hair: '#e8c56e', hairStyle: 'short', hat: { style: 'beanie', color: '#f2a7b5' }, coat: '#4f8fd0', scarf: '#fff1d6', mitts: '#e8647c' },
  maple: { ...BASE, skin: '#e2a679', hair: '#e8e2ee', hairStyle: 'short', hat: { style: 'top', color: '#7a3b52', band: '#ffd166' }, coat: '#a9483f', scarf: '#ffd166', beard: '#f4f0f7' },
  pearl: { ...BASE, skin: '#b97f58', hair: '#33272a', hairStyle: 'bun', hat: null, coat: '#4f8fb5', scarf: '#fff1d6', apron: '#e9f5f7' },
  nana: { ...BASE, hair: '#d9d3e6', hairStyle: 'bun', hat: null, coat: '#9a6fb0', scarf: '#f2a7b5', apron: '#fff1d6', glasses: true },
  bram: { ...BASE, skin: '#eab48a', hair: '#c46a2e', hairStyle: 'short', hat: { style: 'flat', color: '#8a6a3f' }, coat: '#c98b3e', scarf: null, beard: '#c46a2e' },
  flint: { ...BASE, skin: '#8f5f43', hair: '#2b2130', hairStyle: 'short', hat: null, coat: '#5b5570', scarf: '#e5703a', apron: '#7a4a2e', beard: '#2b2130' },
  wren: { ...BASE, skin: '#d99e74', hair: '#5a3a2a', hairStyle: 'long', hat: { style: 'straw', color: '#e8c56e', band: '#4f8a6b' }, coat: '#6fae7f', scarf: '#f7d08a' },
  pip: { ...BASE, hair: '#e0a040', hairStyle: 'none', hat: { style: 'hood', color: '#e5703a' }, coat: '#e5703a', scarf: '#8ecae6', small: true },
};

export type Step = 0 | 1 | 2;

export const PERSON_W = 22;
export const PERSON_H = 35;

function drawHat(p: Paint, look: Look, side: boolean, y: number): void {
  if (!look.hat) return;
  const { style, color, band } = look.hat;
  const shade = dark(color);
  const shine = light(color, 0.45);
  const x = 4;
  if (style === 'beanie') {
    p(9, y - 3, 4, 3, '#fff6dc');
    p(9, y - 1, 4, 1, '#e3cf9e');
    p(x + 3, y, 8, 1, color);
    p(x + 1, y + 1, 12, 4, color);
    p(x + 3, y + 1, 3, 1, shine);
    p(x + 2, y + 2, 2, 1, shine);
    for (let i = 0; i < 14; i++) p(x + i, y + 5, 1, 2, i % 2 ? shade : color);
  } else if (style === 'flat') {
    p(x + 2, y + 2, 10, 1, color);
    p(x, y + 3, 14, 3, color);
    p(x + 2, y + 3, 4, 1, shine);
    p(side ? x + 7 : x, y + 6, side ? 9 : 14, 1, shade);
  } else if (style === 'straw') {
    p(x + 3, y + 1, 8, 1, color);
    p(x + 2, y + 2, 10, 3, color);
    p(x + 4, y + 2, 3, 1, shine);
    p(x + 2, y + 4, 10, 1, band ?? shade);
    p(x - 2, y + 5, 18, 2, color);
    p(x - 2, y + 6, 18, 1, shade);
  } else if (style === 'top') {
    p(x + 3, y - 4, 8, 8, color);
    p(x + 4, y - 4, 2, 7, shine);
    p(x + 3, y + 2, 8, 2, band ?? shade);
    p(x + 1, y + 4, 12, 2, color);
    p(x + 1, y + 5, 12, 1, shade);
  } else {
    p(x + 3, y, 8, 1, color);
    p(x + 1, y + 1, 12, 5, color);
    p(x + 3, y + 1, 4, 1, shine);
    p(x, y + 4, 2, 9, color);
    p(x + 12, y + 4, 2, 9, shade);
    // Little ears.
    p(x + 1, y - 2, 3, 3, color);
    p(x + 10, y - 2, 3, 3, color);
  }
}

/** Sitting is only drawn from the front, with `step` kicking one foot or the other. */
type Pose = 'standing' | 'hugging' | 'sitting' | 'sleeping';

function drawPerson(p: Paint, look: Look, dir: 'down' | 'up' | 'right', step: Step, pose: Pose = 'standing'): void {
  const hugging = pose === 'hugging';
  const sitting = pose === 'sitting';
  const { skin, hair, coat, legs, boots } = look;
  const coatDark = dark(coat, 0.24);
  const hairDark = dark(hair, 0.25);
  const ground = 30;
  const short = look.small ? 3 : 0;
  const bob = sitting ? -2 : step === 0 ? 0 : -1;

  // Legs, one lifted at a time.
  const leg = (x: number, lift: number) => {
    p(x, ground - 5, 3, 4 - lift, legs);
    p(x, ground - 1 - lift, 3, 2, boots);
  };
  if (sitting) {
    // Feet hanging over the edge. The lap goes over the coat, further down.
    for (const [x, lift] of [[6, step === 1 ? 1 : 0], [13, step === 2 ? 1 : 0]] as const) {
      p(x, ground - 4, 3, 3 - lift, dark(legs, 0.35));
      p(x, ground - 1 - lift, 3, 1, boots);
      p(x - 1, ground - lift, 5, 1, boots);
    }
  } else if (dir === 'right') {
    leg(step === 1 ? 6 : step === 2 ? 11 : 8, step === 1 ? 1 : 0);
    leg(step === 1 ? 12 : step === 2 ? 7 : 10, step === 2 ? 1 : 0);
  } else {
    leg(7, step === 1 ? 1 : 0);
    leg(12, step === 2 ? 1 : 0);
  }

  // Coat.
  const y = 16 + bob + short;
  const bottom = ground - 4 + bob - y;
  const x0 = dir === 'right' ? 7 : 6;
  const width = dir === 'right' ? 8 : 10;
  p(x0, y, width, bottom, coat);
  p(x0 + width - 2, y + 2, 2, bottom - 2, coatDark);
  p(x0 - 1, y + bottom - 3, width + 2, 2, coat);
  p(x0 - 1, y + bottom - 1, width + 2, 2, look.trim);
  if (look.apron && dir !== 'up') {
    p(dir === 'right' ? 11 : 7, y + 3, dir === 'right' ? 4 : 8, bottom - 2, look.apron);
    p(dir === 'right' ? 11 : 7, y + 3, dir === 'right' ? 4 : 8, 1, dark(look.apron, 0.15));
  } else if (dir === 'down') {
    p(11, y + 3, 1, bottom - 4, coatDark);
    p(9, y + 4, 1, 1, look.trim);
    p(9, y + 6, 1, 1, look.trim);
  }

  if (sitting) {
    // Knees towards us, lit from above.
    for (const x of [5, 12]) {
      p(x, ground - 7, 5, 4, legs);
      p(x, ground - 7, 5, 2, light(legs, 0.3));
    }
    p(10, ground - 7, 2, 2, dark(legs, 0.3));
  }

  // Arms swing against the legs.
  const arm = (x: number, swing: number, shade: string) => {
    p(x, y + 1 + swing, 2, 5, shade);
    p(x, y + 6 + swing, 2, 2, look.mitts);
  };
  // In a hug they are drawn apart, to go round the other person.
  if (dir === 'right') {
    if (!hugging) arm(step === 1 ? 12 : step === 2 ? 8 : 10, 0, coatDark);
  } else {
    arm(4, step === 1 && !sitting ? 1 : 0, coat);
    arm(16, step === 2 && !sitting ? 1 : 0, coatDark);
  }

  // Head: a big round one, so the hat and hair do the talking.
  const h = 5 + bob + short;
  if (look.hairStyle === 'long') {
    p(4, h + 3, 14, 12, hair);
    p(4, h + 13, 3, 3, hairDark);
    p(dir === 'right' ? 4 : 15, h + 13, 3, 3, hairDark);
    if (dir === 'right') p(12, h + 6, 6, 10, coat);
  }
  if (dir === 'up') {
    p(5, h + 2, 12, 10, look.hairStyle === 'none' ? look.hat!.color : hair);
    p(4, h + 4, 14, 6, look.hairStyle === 'none' ? look.hat!.color : hair);
    if (look.hairStyle !== 'none') {
      p(7, h + 7, 1, 4, hairDark);
      p(11, h + 6, 1, 5, hairDark);
      p(15, h + 7, 1, 4, hairDark);
    }
    if (look.hairStyle === 'long') {
      p(4, h + 9, 14, 6, hair);
      for (const x of [6, 9, 13, 16]) p(x, h + 8, 1, 7, hairDark);
    }
  } else {
    p(5, h + 2, 12, 11, skin);
    p(4, h + 4, 14, 7, skin);
    p(5, h + 12, 12, 1, dark(skin, 0.18));
    if (dir === 'down') {
      p(4, h + 2, 14, 4, hair);
      p(4, h + 6, 2, 3, hair);
      p(16, h + 6, 2, 3, hairDark);
      p(8, h + 6, 2, 1, hair);
      if (pose === 'sleeping') {
        for (const x of [7, 13]) p(x, h + 10, 2, 1, '#33203f');
      } else {
        p(7, h + 8, 2, 3, '#33203f');
        p(13, h + 8, 2, 3, '#33203f');
        p(7, h + 8, 1, 1, '#fff');
        p(13, h + 8, 1, 1, '#fff');
      }
      p(5, h + 11, 2, 1, '#f0958f');
      p(15, h + 11, 2, 1, '#f0958f');
    } else {
      p(4, h + 2, 13, 4, hair);
      p(4, h + 5, 7, 6, hair);
      p(5, h + 10, 4, 2, hairDark);
      if (hugging) {
        // Eyes shut, smiling.
        p(13, h + 9, 3, 1, '#33203f');
        p(12, h + 10, 1, 1, '#33203f');
        p(16, h + 10, 1, 1, '#33203f');
      } else {
        p(14, h + 8, 2, 3, '#33203f');
        p(14, h + 8, 1, 1, '#fff');
      }
      p(12, h + 11, 2, 1, '#f0958f');
    }
    if (look.glasses) {
      const lens = '#b08fd0';
      if (dir === 'down') {
        for (const x of [6, 12]) {
          p(x, h + 7, 4, 1, lens);
          p(x, h + 11, 4, 1, lens);
          p(x, h + 8, 1, 3, lens);
          p(x + 3, h + 8, 1, 3, lens);
        }
        p(10, h + 8, 2, 1, lens);
      } else p(13, h + 7, 4, 1, lens);
    }
    if (look.beard) {
      const beard = look.beard;
      if (dir === 'down') {
        p(5, h + 11, 12, 2, beard);
        p(6, h + 13, 10, 2, beard);
        p(8, h + 15, 6, 1, dark(beard, 0.12));
        p(10, h + 11, 2, 1, dark(skin, 0.3));
      } else {
        p(9, h + 11, 9, 2, beard);
        p(10, h + 13, 7, 2, beard);
      }
    }
  }
  if (look.hairStyle === 'bun') {
    p(4, h + 1, 14, 3, hair);
    p(6, h, 10, 1, hair);
    p(8, h - 4, 6, 4, hair);
    p(9, h - 4, 2, 1, light(hair, 0.4));
    p(8, h - 1, 6, 1, hairDark);
  } else if (!look.hat) {
    p(6, h, 10, 1, hair);
    p(4, h + 1, 14, 3, hair);
    p(6, h + 1, 4, 1, light(hair, 0.25));
  }

  // Scarf, over the coat and under the chin.
  if (look.scarf) {
    const s = look.scarf;
    p(6, h + 12, 10, 2, s);
    p(6, h + 13, 10, 1, dark(s));
    if (dir === 'down' && !look.beard) {
      p(13, h + 14, 2, 4, s);
      p(13, h + 17, 2, 1, dark(s));
    }
    if (dir === 'up') p(7, h + 14, 2, 4, s);
    if (dir === 'right') p(5, h + 13, 2, 4 - (step ? 1 : 0), s);
  }
  drawHat(p, look, dir === 'right', h - 1);
}

export const personSprite = cached((who: keyof typeof LOOKS, dir: Dir, step: Step): Sprite => {
  if (dir === 'left') return flipped(personSprite(who, 'right', step));
  return makeSprite(PERSON_W, PERSON_H, (p) => drawPerson((x, y, w, h, c) => p(x, y + 3, w, h, c), LOOKS[who], dir, step), { ax: 11, ay: 34 });
});

type Side = 'left' | 'right';

/** Someone in a hug, facing `dir`, without the arm that shows. */
export const hugSprite = cached((who: keyof typeof LOOKS, dir: Side): Sprite => {
  if (dir === 'left') return flipped(hugSprite(who, 'right'));
  return makeSprite(PERSON_W, PERSON_H, (p) => drawPerson((x, y, w, h, c) => p(x, y + 3, w, h, c), LOOKS[who], 'right', 0, 'hugging'), { ax: 11, ay: 34 });
});

/** The arm that goes round the other one's back, over both of them. One goes high and the other low. */
export const hugArmSprite = cached((who: keyof typeof LOOKS, dir: Side, low: boolean): Sprite => {
  if (dir === 'left') return flipped(hugArmSprite(who, 'right', low));
  const { coat, mitts } = LOOKS[who];
  const y = low ? 24 : 21;
  return makeSprite(26, PERSON_H, (p) => {
    p(12, y, 10, 2, light(coat, 0.15));
    p(22, y, 2, 2, mitts);
  }, { ax: 11, ay: 34 });
});

/** Sitting on a bench or a sofa, seen from the front. `lean` tips the head to the left (-1) or right (1). */
export const sittingSprite = cached((who: keyof typeof LOOKS, kick: Step, lean: -1 | 0 | 1): Sprite =>
  makeSprite(PERSON_W + 4, PERSON_H, (p) => drawPerson((x, y, w, h, c) => {
    // Row by row, so that the head goes over further than the shoulders and the lap stays put.
    for (let row = Math.round(y); row < Math.round(y + h); row++) p(x + 2 + (row < 17 ? lean * 2 : row < 21 ? lean : 0), row + 3, w, 1, c);
  }, LOOKS[who], 'down', kick, 'sitting'), { ax: 13, ay: 34 }));

/** Fast asleep: all that shows above the blanket. */
export const sleepingSprite = cached((who: keyof typeof LOOKS): Sprite =>
  makeCrop(makeSprite(PERSON_W, PERSON_H, (p) => drawPerson((x, y, w, h, c) => p(x, y + 3, w, h, c), LOOKS[who], 'down', 0, 'sleeping'), { ax: 11 }), 22));

/** Sitting on a bird, or a dock: the same person without legs. */
export const seatedSprite = cached((who: keyof typeof LOOKS, dir: Dir): Sprite => {
  const s = personSprite(who, dir, 0);
  return makeCrop(s, 29);
});

function makeCrop(s: Sprite, h: number): Sprite {
  const image = document.createElement('canvas');
  image.width = s.w;
  image.height = h;
  image.getContext('2d')!.drawImage(s.image, 0, 0);
  return { image, w: s.w, h, ax: s.ax, ay: h - 1 };
}

/** Head and shoulders, for the talk box. */
export const portrait = cached((who: keyof typeof LOOKS): HTMLCanvasElement => makeCrop(personSprite(who, 'down', 0), 27).image);
