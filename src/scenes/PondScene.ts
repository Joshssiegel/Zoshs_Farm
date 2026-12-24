import Phaser from 'phaser';
import { canOpenCollection } from '../logic/collection';
import { createFishing, dismiss, press, update, type Fishing, type FishingStep } from '../logic/fishing';
import { browserStore } from '../state/browserStore';
import { loadSave, updateSettings, writeSave, type SaveData } from '../state/save';
import { createCard } from './card';
import { createCollection } from './collection';
import { createHud, element } from './hud';
import { bindInput, type Input } from './input';
import { phaseMessage } from './messages';
import { drawMinigame, minigameTally } from './minigames';
import { canvasPaint, type Paint } from './pixels';
import { drawPond, GRID_HEIGHT, GRID_WIDTH } from './scenery';
import { createSound } from './sound';

/** Draws the fishing state and passes input to the logic layer. The rules all live there. */
export class PondScene extends Phaser.Scene {
  private fishing: Fishing = createFishing();
  private save: SaveData = loadSave(browserStore);
  private texture!: Phaser.Textures.CanvasTexture;
  private paint!: Paint;
  private hud!: ReturnType<typeof createHud>;
  private pointer!: Input;
  private card!: ReturnType<typeof createCard>;
  private tones!: ReturnType<typeof createSound>;
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    super('pond');
  }

  get phase(): Fishing['phase'] {
    return this.fishing.phase;
  }

  create(): void {
    this.texture = this.textures.createCanvas('pond', GRID_WIDTH, GRID_HEIGHT)!;
    this.paint = canvasPaint(this.texture.getContext());
    this.add.image(0, 0, 'pond').setOrigin(0);

    this.hud = createHud({
      fish: (keyboard) => collection.open(keyboard),
      night: () => this.commit(updateSettings(this.save, { night: !this.save.settings.night })),
      mute: () => this.commit(updateSettings(this.save, { muted: !this.save.settings.muted })),
    });
    const collection = createCollection(this.hud.fishButton, () => this.save);
    this.card = createCard(() => this.apply({ fishing: dismiss(this.fishing), save: this.save, events: [] }));
    this.tones = createSound(() => this.save.settings.muted);
    this.pointer = bindInput(element('game'), () => this.apply(press(this.fishing, this.save)));

    this.hud.show(this.save);
    this.hud.say(phaseMessage(this.fishing));
    this.hud.allowCollection(canOpenCollection(this.fishing.phase));
    this.render();
  }

  override update(_time: number, delta: number): void {
    this.apply(update(this.fishing, this.save, delta / 1000, this.pointer.holding(), Math.random));
    this.render();
  }

  private apply({ fishing, save, events }: FishingStep): void {
    const changedPhase = fishing.phase !== this.fishing.phase;
    this.fishing = fishing;
    this.commit(save);
    this.tones.play(events);
    if (changedPhase) {
      this.hud.say(phaseMessage(fishing));
      this.card.show(fishing);
      this.hud.allowCollection(canOpenCollection(fishing.phase));
    } else if (fishing.phase === 'minigame' && events.length > 0) {
      const tally = minigameTally(fishing.minigame);
      if (tally !== null) this.hud.say(tally);
    }
  }

  private commit(save: SaveData): void {
    if (save === this.save) return;
    this.save = save;
    writeSave(browserStore, save);
    this.hud.show(save);
  }

  private render(): void {
    drawPond(this.paint, this.fishing, this.game.loop.time / 1000, this.save.settings.night, this.reducedMotion.matches);
    if (this.fishing.phase === 'minigame') drawMinigame(this.paint, this.fishing.minigame);
    this.texture.refresh();
  }
}
