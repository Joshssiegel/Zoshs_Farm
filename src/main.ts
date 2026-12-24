import Phaser from 'phaser';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: 90,
  height: 160,
  pixelArt: true,
  backgroundColor: '#1d2150',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [],
});
