/** Typed wrapper around the voidbot DROID engine, compiled to WebAssembly. */

import type { LoadReport } from '../core/check';
import create, { type EngineModule } from './generated/engine.js';

export class DroidEngine {
  readonly tickRate: number;
  private readonly calls;

  private constructor(private readonly module: EngineModule) {
    const wrap = <T>(
      name: string,
      result: 'string' | 'number' | null,
      args: ('string' | 'number')[] = [],
    ): T => module.cwrap(name, result, args);
    this.calls = {
      load: wrap<(patch: string, seed: number) => string>('droid_load', 'string', [
        'string',
        'number',
      ]),
      tickRate: wrap<() => number>('droid_tick_rate', 'number'),
      set: wrap<(name: string, value: number) => number>('droid_set', 'number', [
        'string',
        'number',
      ]),
      patchInput: wrap<(n: number, patched: number) => void>('droid_patch_input', null, [
        'number',
        'number',
      ]),
      get: wrap<(name: string) => number>('droid_get', 'number', ['string']),
      probe: wrap<(name: string) => number>('droid_probe', 'number', ['string']),
      clearProbes: wrap<() => void>('droid_clear_probes', null),
      run: wrap<(ticks: number, every: number) => number>('droid_run', 'number', [
        'number',
        'number',
      ]),
    };
    this.tickRate = this.calls.tickRate();
  }

  static async create(wasmBinary?: ArrayBufferLike): Promise<DroidEngine> {
    return new DroidEngine(await create(wasmBinary ? { wasmBinary } : {}));
  }

  /** Starts a patch from scratch. The seed fixes everything random in it. */
  load(patch: string, seed = 1): LoadReport {
    return JSON.parse(this.calls.load(patch, seed)) as LoadReport;
  }

  /** Sets a register in DROID units. Writing to an input also plugs in its cable. */
  set(register: string, value: number): boolean {
    return this.calls.set(register, value) === 1;
  }

  /** Pulls the cable out of an input, so that its N register takes over. */
  unplug(input: number): void {
    this.calls.patchInput(input, 0);
  }

  get(signal: string): number {
    return this.calls.get(signal);
  }

  /** Chooses the signals that `run` records. Unknown names are reported as false. */
  probe(signals: string[]): boolean[] {
    this.calls.clearProbes();
    return signals.map((name) => this.calls.probe(name) >= 0);
  }

  /**
   * Advances time. Records one frame after every `every` ticks, each with one value per known probe.
   * The result is a copy, so it stays valid after the next call.
   */
  run(ticks: number, every = 0, width = 0): Float32Array {
    const pointer = this.calls.run(ticks, every) >> 2;
    const frames = every > 0 ? Math.floor(ticks / every) : 0;
    return this.module.HEAPF32.slice(pointer, pointer + frames * width);
  }
}
