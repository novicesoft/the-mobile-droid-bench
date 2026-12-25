/** Keeps a patch running in step with the screen and tells the display when to redraw. */

import type { DroidEngine } from '../sim/engine';
import { Player } from '../sim/player';
import { defaultControl } from '../sim/suggest';
import { Speaker } from './speaker';

export class Simulation {
  readonly player: Player;
  readonly speaker = new Speaker();
  private readonly drawings = new Set<() => void>();
  private request = 0;
  private last = 0;

  constructor(engine: DroidEngine) {
    this.player = new Player(engine);
  }

  load(patch: string, signals: string[], controls: string[]): void {
    for (const name of controls)
      if (!this.player.controls.has(name)) this.player.controls.set(name, defaultControl(name));
    this.player.load(patch, signals);
    this.draw();
  }

  /** Registers a function that runs after every simulated screen frame. */
  onDraw(drawing: () => void): () => void {
    this.drawings.add(drawing);
    drawing();
    return () => this.drawings.delete(drawing);
  }

  /** The newest value of a recorded signal in DROID units. */
  value(signal: string): number {
    return this.player.past(this.player.signals.indexOf(signal), 0);
  }

  start(): void {
    if (this.request) return;
    this.last = performance.now();
    const step = (now: number) => {
      this.player.advance(Math.max(0, now - this.last) / 1000);
      this.last = now;
      this.speaker.update((signal) => this.value(signal));
      this.draw();
      this.request = requestAnimationFrame(step);
    };
    this.request = requestAnimationFrame(step);
  }

  stop(): void {
    cancelAnimationFrame(this.request);
    this.request = 0;
    this.speaker.mute();
  }

  private draw(): void {
    this.drawings.forEach((drawing) => drawing());
  }
}
