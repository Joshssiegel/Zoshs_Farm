import Phaser from 'phaser';

/** Something that can be updated and drawn once a frame. */
export interface Show {
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, now: number, dt: number): void;
}

/** Puts one pixel canvas on the screen and runs the loop. What is on it is up to the show. */
export class GameScene extends Phaser.Scene {
  private texture!: Phaser.Textures.CanvasTexture;
  private image!: Phaser.GameObjects.Image;
  private size = { width: 90, height: 160 };

  constructor(private show: () => Show | null) {
    super('game');
  }

  create(): void {
    this.texture = this.textures.createCanvas('screen', this.size.width, this.size.height)!;
    this.image = this.add.image(0, 0, 'screen').setOrigin(0);
    this.resize(this.size.width, this.size.height);
  }

  /** The grid the show is drawn on. Can be called before the scene has started. */
  resize(width: number, height: number): void {
    this.size = { width, height };
    if (!this.texture) return;
    this.scale.resize(width, height);
    this.texture.setSize(width, height);
    this.image.setFrame(this.image.frame.name);
    this.texture.getContext().imageSmoothingEnabled = false;
  }

  override update(_time: number, delta: number): void {
    const show = this.show();
    if (!show) return;
    const dt = delta / 1000;
    show.update(dt);
    const { width, height } = this.size;
    show.draw(this.texture.getContext(), width, height, this.game.loop.time / 1000, Math.min(dt, 0.1));
    this.texture.refresh();
  }
}
