import { cached, makeSprite, type Sprite } from './sprite';

const BLUE = '#4f8fb5';
const POST = '#b98252';

/** The mailbox. With something in it, its flag is up and an envelope peeks out. */
export const mailboxSprite = cached((full: boolean): Sprite => makeSprite(24, 36, (p) => {
  p(9, 21, 3, 13, POST);
  p(3, 13, 14, 9, BLUE); p(4, 11, 12, 2, BLUE); p(4, 12, 10, 1, '#8ecae6'); p(5, 15, 6, 5, '#3a6f91');
  if (full) {
    p(1, 15, 9, 6, '#fff6dc'); p(1, 20, 9, 1, '#d9b98a');
    p(2, 16, 2, 1, '#b9927a'); p(7, 16, 2, 1, '#b9927a'); p(4, 17, 3, 1, '#b9927a'); p(5, 17, 1, 2, '#e5484d');
    p(17, 2, 2, 16, '#fff6dc');
    p(10, 2, 7, 7, '#e5484d'); p(10, 2, 7, 1, '#ff8a80'); p(10, 8, 7, 1, '#b53038');
  } else {
    // Folded down along its side.
    p(16, 17, 2, 2, '#d9cfe0'); p(12, 18, 5, 1, '#d9cfe0'); p(12, 17, 3, 3, '#a9484a');
  }
}, { ax: 10, ay: 35 }));
