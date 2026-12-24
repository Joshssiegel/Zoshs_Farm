import Phaser from 'phaser';
import { createFishing, press, update, type Fishing, type FishingStep } from '../logic/fishing';
import { browserStore } from '../state/browserStore';
import { loadSave, updateSettings, writeSave, type SaveData } from '../state/save';
import { createHud, element } from './hud';
import { bindInput, type Input } from './input';
import { phaseMessage } from './messages';
import { canvasPaint, type Paint } from './pixels';
import { drawPond, GRID_HEIGHT, GRID_WIDTH } from './scenery';

/** Draws the fishing state and passes input to the logic layer. The rules all live there. */
export class PondScene extends Phaser.Scene {
  private fishing: Fishing = createFishing();
  private save: SaveData = loadSave(browserStore);
  private texture!: Phaser.Textures.CanvasTexture;
  private paint!: Paint;
  private hud!: ReturnType<typeof createHud>;
  private pointer!: Input;

  constructor() {
    super('pond');
  }

  create(): void {
    this.texture = this.textures.createCanvas('pond', GRID_WIDTH, GRID_HEIGHT)!;
    this.paint = canvasPaint(this.texture.getContext());
    this.add.image(0, 0, 'pond').setOrigin(0);

    this.hud = createHud(() => {
      this.commit(updateSettings(this.save, { night: !this.save.settings.night }));
      this.render();
    });
    this.pointer = bindInput(element('game'), () => this.apply(press(this.fishing, this.save)));

    this.hud.show(this.save);
    this.hud.say(phaseMessage(this.fishing));
    this.render();
  }

  override update(_time: number, delta: number): void {
    this.apply(update(this.fishing, this.save, delta / 1000, this.pointer.holding(), Math.random));
    this.render();
  }

  private apply({ fishing, save }: FishingStep): void {
    const changedPhase = fishing.phase !== this.fishing.phase;
    this.fishing = fishing;
    this.commit(save);
    if (changedPhase) this.hud.say(phaseMessage(fishing));
  }

  private commit(save: SaveData): void {
    if (save === this.save) return;
    this.save = save;
    writeSave(browserStore, save);
    this.hud.show(save);
  }

  private render(): void {
    drawPond(this.paint, this.fishing, this.game.loop.time / 1000, this.save.settings.night);
    this.texture.refresh();
  }
}
