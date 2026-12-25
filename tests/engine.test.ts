/** Integration tests: patches run in the real engine, compiled to WebAssembly. */

import { beforeAll, describe, expect, it } from 'vitest';
import { checkPatch } from '../src/core/check';
import { DEFAULT_RIG } from '../src/core/rig';
import type { DroidEngine } from '../src/sim/engine';
import { Player } from '../src/sim/player';
import { runScenario } from '../src/sim/scenario';
import { noteName } from '../src/sim/sources';
import { createEngine, example, firmware } from './helpers';

let engine: DroidEngine;
beforeAll(async () => {
  engine = await createEngine();
});

const check = (text: string) => checkPatch(text, firmware, DEFAULT_RIG, (t) => engine.load(t));

describe('patch check with the engine', () => {
  it.each(['chord-follower', 'slider-sequencer', 'four-attenuverters'])('accepts %s', (name) => {
    const result = check(example(name));
    expect(result.problems).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.ramUsed).toBeGreaterThan(0);
    expect(result.ramUsed).toBeLessThan(result.ramTotal);
  });

  it.each([
    ['unknown circuit', '[wobble]\nhz = 1', 1],
    ['unknown parameter', '[lfo]\nvolume = 1\nsine = O1', 2],
    ['unknown register', '[lfo]\nhz = Q1\nsine = O1', 2],
    ['cable without a reader', '[lfo]\nsine = _WAVE', 2],
    ['line that is too long', `[lfo]\nhz = 0.${'1'.repeat(70)}\nsine = O1`, 2],
  ])('rejects a patch with: %s', (_, text, line) => {
    const result = check(text);
    expect(result.ok).toBe(false);
    expect(result.problems.filter((p) => p.severity === 'error').map((p) => p.line)).toContain(
      line,
    );
  });

  it('rejects an empty patch', () => {
    expect(check('# Nothing here').ok).toBe(false);
  });
});

describe('examples do what they promise', () => {
  const pot = (index: number, count: number) => (index + 0.5) / count;

  it('chord follower builds the triad on the incoming note inside the key', () => {
    const chord = (key: number, mode: number, semitone: number) => {
      const { steps } = runScenario(
        engine,
        example('chord-follower'),
        [{ set: { 'P1.1': pot(key, 12), 'P1.2': pot(mode, 7), I1: semitone / 12 }, ms: 50 }],
        ['O1', 'O2', 'O3'],
      );
      return Object.values(steps[0]!)
        .map((r) => noteName(r.end))
        .join(' ');
    };
    expect(chord(0, 0, 0)).toBe('C0 E0 G0');
    expect(chord(0, 0, 2)).toBe('D0 F0 A0');
    expect(chord(0, 0, 11)).toBe('B0 D1 F1');
    expect(chord(7, 0, 2)).toBe('D0 F♯0 A0');
    expect(chord(0, 5, 0)).toBe('C0 D♯0 G0');
  });

  it('slider sequencer steps through the sliders and skips muted gates', () => {
    const sliders = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [`P5.${i + 1}`, i / 8]));
    const gates = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((i) => [`S5.${i}`, i % 2]));
    const { steps } = runScenario(
      engine,
      example('slider-sequencer'),
      [
        {
          set: { ...sliders, ...gates, 'P1.1': 0, 'P1.2': pot(0, 12), 'P1.3': 0.5, I1: 0 },
          ms: 50,
        },
        { clock: { I1: 120 }, ms: 1000 },
      ],
      ['O1', 'G1'],
    );
    expect(steps[1]!.G1!.rises).toBe(4);
    expect(steps[1]!.O1!.max).toBeGreaterThan(1.2);
  });

  it('slider sequencer runs on its own clock when nothing is plugged in', () => {
    const { steps } = runScenario(
      engine,
      example('slider-sequencer'),
      [{ set: { 'P1.1': pot(6, 15), 'S5.1': 1, 'S5.2': 1, 'S5.3': 1, 'S5.4': 1 }, ms: 1000 }],
      ['G1'],
    );
    expect(steps[0]!.G1!.rises).toBeGreaterThan(2);
  });

  it('four attenuverters scale, invert, mute and add', () => {
    const run = (set: Record<string, number>) =>
      runScenario(engine, example('four-attenuverters'), [{ set, ms: 20 }], ['O1', 'O5']).steps[0]!;
    expect(run({ 'P5.1': 0.5, 'S5.1': 0 }).O1!.end).toBeCloseTo(2.5, 2);
    expect(run({ 'P5.1': 0, 'S5.1': 2, I1: 4 }).O1!.end).toBeCloseTo(-4, 2);
    expect(run({ 'P5.1': 1, 'S5.1': 1, I1: 4 }).O1!.end).toBeCloseTo(0, 2);
    const added = run({ 'P5.1': 0.5, 'S5.1': 0, I1: 4, I5: 1 });
    expect(added.O1!.end).toBeCloseTo(3, 2);
    expect(added.O5!.end).toBeCloseTo(3, 2);
  });
});

describe('real-time player', () => {
  it('records signals and keeps controls when a patch is reloaded', () => {
    const player = new Player(engine);
    const patch = '[p10]\n[copy]\ninput = P1.1\noutput = O1';
    player.load(patch, ['O1']);
    player.setControl('P1.1', 0.4);
    player.advance(0.05);
    expect(player.past(0, 0)).toBeCloseTo(0.4, 3);
    player.load(patch, ['O1']);
    expect(player.past(0, 0)).toBe(0);
    player.advance(0.05);
    expect(player.past(0, 0)).toBeCloseTo(0.4, 3);
  });

  it('returns to the internal default when a cable is pulled out', () => {
    const player = new Player(engine);
    player.load('[copy]\ninput = 3V\noutput = N1\n[copy]\ninput = I1\noutput = O1', ['O1']);
    player.advance(0.05);
    expect(player.past(0, 0)).toBeCloseTo(0.3, 3);
    player.setSource('I1', { kind: 'voltage', volts: 7 });
    player.advance(0.05);
    expect(player.past(0, 0)).toBeCloseTo(0.7, 3);
    player.setSource('I1', { kind: 'off' });
    player.advance(0.05);
    expect(player.past(0, 0)).toBeCloseTo(0.3, 3);
  });

  it('does not try to catch up after a long pause', () => {
    const player = new Player(engine);
    player.load('[lfo]\nsine = O1', ['O1']);
    player.advance(3600);
    expect(player.seconds).toBeLessThanOrEqual(0.1);
  });
});
