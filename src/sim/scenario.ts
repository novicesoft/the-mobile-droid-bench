/** Runs a patch through scripted steps. Used by the assistant and by tests. */

import type { LoadReport } from '../core/check';
import type { DroidEngine } from './engine';
import { HIGH, isJack, toRaw, toVolts } from './jacks';
import { sourceVolts, type Source } from './sources';

export interface Step {
  /** Registers to set: volts for I and G jacks, raw values for controls (pots 0 to 1). */
  set?: Record<string, number>;
  /** Clocks to connect to input jacks, by jack name and BPM (sixteenth notes). */
  clock?: Record<string, number>;
  /** How long to run after applying the changes. */
  ms: number;
}

export interface Reading {
  /** Value at the end of the step. Volts for jacks, raw values otherwise. */
  end: number;
  min: number;
  max: number;
  /** Number of times the signal went high. */
  rises: number;
}

export interface ScenarioResult {
  report: LoadReport;
  unknown: string[];
  /** One entry per step, by signal name. */
  steps: Record<string, Reading>[];
}

const TICKS_PER_SAMPLE = 6;
/** Simulated time allowed for all steps together, so that the page stays responsive. */
const MAX_MS = 60_000;

export function runScenario(
  engine: DroidEngine,
  patch: string,
  steps: Step[],
  read: string[],
): ScenarioResult {
  const report = engine.load(patch);
  if (!report.ok) return { report, unknown: [], steps: [] };

  const known = engine.probe(read);
  const signals = read.filter((_, i) => known[i]);
  const unknown = read.filter((_, i) => !known[i]);
  const clocks = new Map<string, { source: Source; start: number }>();
  const results: Record<string, Reading>[] = [];
  const secondsPerSample = TICKS_PER_SAMPLE / engine.tickRate;
  let time = 0;
  let budget = MAX_MS;

  for (const step of steps) {
    for (const [name, value] of Object.entries(step.set ?? {})) {
      clocks.delete(name);
      if (!engine.set(name, isJack(name) ? toRaw(name, value) : value)) unknown.push(name);
    }
    for (const [name, bpm] of Object.entries(step.clock ?? {}))
      clocks.set(name, { source: { kind: 'clock', bpm }, start: time });

    const readings = signals.map(() => ({ end: 0, min: Infinity, max: -Infinity, rises: 0 }));
    const high = signals.map((name) => engine.get(name) >= HIGH);
    const ms = Math.min(Math.max(Number(step.ms) || 0, 1), budget);
    budget -= ms;
    if (ms <= 0) break;
    const samples = Math.ceil(ms / 1000 / secondsPerSample);
    for (let i = 0; i < samples; i++) {
      for (const [name, { source, start }] of clocks)
        engine.set(name, toRaw(name, sourceVolts(source, time - start) ?? 0));
      const frame = engine.run(TICKS_PER_SAMPLE, TICKS_PER_SAMPLE, signals.length);
      time += secondsPerSample;
      frame.forEach((raw, s) => {
        const reading = readings[s]!;
        const signal = signals[s]!;
        const value = isJack(signal) ? toVolts(signal, raw) : raw;
        reading.end = value;
        reading.min = Math.min(reading.min, value);
        reading.max = Math.max(reading.max, value);
        if (raw >= HIGH && !high[s]) reading.rises++;
        high[s] = raw >= HIGH;
      });
    }
    results.push(Object.fromEntries(signals.map((name, s) => [name, readings[s]!])));
  }
  return { report, unknown, steps: results };
}
