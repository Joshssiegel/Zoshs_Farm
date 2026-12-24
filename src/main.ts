import Phaser from 'phaser';
import { canReloadForUpdate } from './logic/update';
import { keepUpdated } from './pwa';
import { element } from './scenes/hud';
import { fitStage } from './scenes/layout';
import { PondScene } from './scenes/PondScene';
import { GRID_HEIGHT, GRID_WIDTH } from './scenes/scenery';

fitStage(element('safe'), element('stage'));

const pond = new PondScene();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'stage',
  width: GRID_WIDTH,
  height: GRID_HEIGHT,
  pixelArt: true,
  backgroundColor: '#1d2150',
  // CSS scales the canvas with the stage, and the game has its own input and sound.
  scale: { mode: Phaser.Scale.NONE },
  input: { keyboard: false, mouse: false, touch: false },
  audio: { noAudio: true },
  fps: { smoothStep: false },
  banner: false,
  scene: [pond],
});

keepUpdated((hidden, touched) => canReloadForUpdate(pond.phase, hidden, touched));
