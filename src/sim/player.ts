/** Runs a patch in real time and keeps a short recording of its signals. */

import type { LoadReport } from '../core/check';
import type { DroidEngine } from './engine';
import { toRaw } from './jacks';
import { sourceVolts, type Source } from './sources';

const TICKS_PER_FRAME = 12;
export const HISTORY_SECONDS = 4;

export class Player {
  readonly sources = new Map<string, Source>();
  readonly controls = new Map<string, number>();
  readonly framesPerSecond: number;
  readonly historyFrames: number;
  /** Ring buffer with one value per signal and frame. */
  history = new Float32Array(0);
  signals: string[] = [];
  /** Frames recorded since the patch was loaded. */
  frames = 0;
  private debt = 0;

  constructor(readonly engine: DroidEngine) {
    this.framesPerSecond = engine.tickRate / TICKS_PER_FRAME;
    this.historyFrames = Math.round(HISTORY_SECONDS * this.framesPerSecond);
  }

  get seconds(): number {
    return this.frames / this.framesPerSecond;
  }

  load(patch: string, signals: string[]): LoadReport {
    const report = this.engine.load(patch);
    this.frames = 0;
    this.debt = 0;
    this.signals = report.ok ? signals.filter((_, i) => this.engine.probe(signals)[i]) : [];
    this.engine.probe(this.signals);
    this.history = new Float32Array(this.historyFrames * this.signals.length);
    for (const [register, value] of this.controls) this.engine.set(register, value);
    return report;
  }

  setControl(register: string, value: number): void {
    this.controls.set(register, value);
    this.engine.set(register, value);
  }

  setSource(register: string, source: Source): void {
    this.sources.set(register, source);
    if (source.kind !== 'off') return;
    this.engine.set(register, 0);
    if (register.startsWith('I')) this.engine.unplug(Number(register.slice(1)));
  }

  /** Advances the simulation by the given time. Long gaps are skipped, not caught up. */
  advance(seconds: number): void {
    this.debt += Math.min(seconds, 0.1) * this.framesPerSecond;
    for (; this.debt >= 1; this.debt--) {
      for (const [register, source] of this.sources) {
        const volts = sourceVolts(source, this.seconds);
        if (volts !== undefined) this.engine.set(register, toRaw(register, volts));
      }
      const frame = this.engine.run(TICKS_PER_FRAME, TICKS_PER_FRAME, this.signals.length);
      this.history.set(frame, (this.frames % this.historyFrames) * this.signals.length);
      this.frames++;
    }
  }

  /** The recorded raw value of a signal, counted back from the newest frame. */
  past(signal: number, framesAgo: number): number {
    if (framesAgo >= this.frames) return 0;
    const frame = (this.frames - 1 - framesAgo) % this.historyFrames;
    return this.history[frame * this.signals.length + signal] ?? 0;
  }
}
