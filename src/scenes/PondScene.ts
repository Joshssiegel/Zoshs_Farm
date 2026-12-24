import Phaser from 'phaser';
import { canOpenCollection } from '../logic/collection';
import { createFishing, dismiss, press, update, type Fishing, type FishingStep } from '../logic/fishing';
import { browserStore } from '../state/browserStore';
import { SAVE_KEY, updateSettings, type SaveData } from '../state/save';
import { createSaveSlot } from '../state/saveSlot';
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
  private saves = createSaveSlot(browserStore);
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

  private get save(): SaveData {
    return this.saves.current;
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
      night: () => this.toggle('night'),
      mute: () => this.toggle('muted'),
    });
    // Another tab saved (or cleared storage, which has no key).
    window.addEventListener('storage', (e) => {
      if (e.key !== SAVE_KEY && e.key !== null) return;
      this.saves.refresh();
      this.hud.show(this.save);
    });
    const collection = createCollection(this.hud.fishButton, () => this.save);
    this.card = createCard(() => this.apply((save) => ({ fishing: dismiss(this.fishing), save, events: [] })));
    this.tones = createSound(() => this.save.settings.muted);
    this.pointer = bindInput(element('game'), () => this.apply((save) => press(this.fishing, save, Math.random)));

    this.hud.show(this.save);
    this.hud.say(phaseMessage(this.fishing));
    this.hud.allowCollection(canOpenCollection(this.fishing.phase));
    this.render();
  }

  override update(_time: number, delta: number): void {
    this.apply((save) => update(this.fishing, save, delta / 1000, this.pointer.holding(), Math.random));
    this.render();
  }

  private apply(step: (save: SaveData) => FishingStep): void {
    const shown = this.save;
    const { fishing, events } = this.saves.apply(step);
    const changedPhase = fishing.phase !== this.fishing.phase;
    this.fishing = fishing;
    if (this.save !== shown) this.hud.show(this.save);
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

  /** Flips a setting from what this tab is showing, even if storage has since moved on. */
  private toggle(setting: 'night' | 'muted'): void {
    const value = !this.save.settings[setting];
    this.saves.apply((save) => ({ save: updateSettings(save, { [setting]: value }) }));
    this.hud.show(this.save);
  }

  private render(): void {
    drawPond(this.paint, this.fishing, this.game.loop.time / 1000, this.save.settings.night, this.reducedMotion.matches);
    if (this.fishing.phase === 'minigame') drawMinigame(this.paint, this.fishing.minigame);
    this.texture.refresh();
  }
}
