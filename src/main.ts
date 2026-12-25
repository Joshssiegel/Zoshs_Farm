import Phaser from 'phaser';
import { createApp } from './app';
import { canReloadForUpdate } from './logic/update';
import { keepUpdated } from './pwa';
import { GameScene } from './scenes/GameScene';
import { createLayout } from './scenes/layout';
import { browserStore } from './state/browserStore';
import { createFarmList } from './state/farms';
import { createSaveSlot } from './state/saveSlot';
import './style.css';
import { element } from './ui/dom';

const scene = new GameScene(() => app);
const layout = createLayout(element('safe'), element('stage'), (width, height) => scene.resize(width, height));
const tabId = Math.random().toString(36).slice(2);
const app = createApp(createSaveSlot(browserStore, tabId, () => Math.floor(Math.random() * 2 ** 32)), layout, createFarmList(browserStore));

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'stage',
  width: 90,
  height: 160,
  pixelArt: true,
  backgroundColor: '#1d2150',
  // CSS scales the canvas with the stage, and the game has its own input and sound.
  scale: { mode: Phaser.Scale.NONE },
  input: { keyboard: false, mouse: false, touch: false },
  audio: { noAudio: true },
  fps: { smoothStep: false },
  banner: false,
  scene: [scene],
});

keepUpdated((hidden, touched) => canReloadForUpdate(app.busy, hidden, touched));
