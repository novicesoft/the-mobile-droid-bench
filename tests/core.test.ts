import { describe, expect, it } from 'vitest';
import { checkRig } from '../src/core/check';
import { composePatch, patchBody } from '../src/core/compose';
import { parsePatch, registerUses, registersIn, stripComment } from '../src/core/patch';
import { DEFAULT_RIG, parseRegister, registerName, registerProblem } from '../src/core/rig';
import { circuitTemplate, emptyPatch } from '../src/core/template';
import { example, firmware } from './helpers';

describe('firmware database', () => {
  it('contains the 76 circuits of blue-7', () => {
    expect(firmware.version).toBe('blue-7');
    expect(firmware.names).toHaveLength(76);
  });

  it('finds parameters by full name, short name and number', () => {
    expect(firmware.jack('switch', 'input16')?.direction).toBe('input');
    expect(firmware.jack('switch', 'input')?.jack.name).toBe('input');
    expect(firmware.jack('algoquencer', 'pt')?.jack.name).toBe('pattern');
    expect(firmware.jack('lfo', 'square')?.direction).toBe('output');
  });

  it('rejects numbers outside a series and unknown names', () => {
    expect(firmware.jack('switch', 'input17')).toBeUndefined();
    expect(firmware.jack('lfo', 'volume')).toBeUndefined();
    expect(firmware.jack('constructor', 'name')).toBeUndefined();
  });

  it('has readable reference pages without LaTeX', () => {
    for (const name of firmware.names) {
      const page = firmware.reference(name)!;
      expect(page).not.toMatch(/\\[a-zA-Z]{2,}|patchexamples|tikz/);
      expect(page).toContain('## Inputs');
    }
    expect(firmware.reference('minifonion')).toContain('  7 | min | Natural minor (aeolian)');
  });
});

describe('registers', () => {
  it('treats both spellings of a G8 jack as the same', () => {
    expect(registerName(parseRegister('G1.3')!)).toBe('G3');
    expect(registerName(parseRegister('g2.3')!)).toBe('G2.3');
  });

  it('knows what the rig has', () => {
    const problem = (name: string) => registerProblem(parseRegister(name)!, DEFAULT_RIG);
    for (const name of ['I8', 'O1', 'N3', 'G8', 'P1.10', 'P3.2', 'B4.8', 'L5.1', 'S5.8', 'R12'])
      expect(problem(name), name).toBeUndefined();
    for (const name of ['O9', 'G2.1', 'P1.11', 'B1.1', 'S3.1', 'P6.1', 'E1.1'])
      expect(problem(name), name).toBeTruthy();
  });

  it('finds registers in expressions but not in cables or text', () => {
    expect(registersIn('I1 * P1.2 + 0.5')).toEqual(['I1', 'P1.2']);
    expect(registersIn('_CLOCK_B1 * -O2')).toEqual(['O2']);
    expect(registersIn('"B1 and O3"')).toEqual([]);
  });
});

describe('patch parser', () => {
  it('reads title, labels, controllers and circuits', () => {
    const patch = parsePatch(example('chord-follower'));
    expect(patch.title).toBe('Chord follower');
    expect(patch.labels[0]).toEqual({
      register: 'I1',
      short: 'V/OCT',
      text: 'Melody or bass note',
    });
    expect(patch.controllers.map((c) => c.name)).toEqual(DEFAULT_RIG.controllers);
    expect(patch.circuits.map((c) => c.name)).toEqual([
      'pot',
      'pot',
      'switch',
      'minifonion',
      'minifonion',
      'minifonion',
    ]);
  });

  it('keeps # inside quoted text', () => {
    expect(stripComment('header = "A#4" # note').trim()).toBe('header = "A#4"');
  });

  it('separates reading from writing', () => {
    const uses = registerUses(
      parsePatch('[lfo]\nhz = P1.1\nsquare = O1\n[copy]\ninput = O1\noutput = O2'),
      firmware,
    );
    expect(uses).toEqual([
      { register: 'P1.1', reads: [2], writes: [] },
      { register: 'O1', reads: [5], writes: [3] },
      { register: 'O2', reads: [], writes: [6] },
    ]);
  });
});

describe('rig check', () => {
  const check = (text: string) => checkRig(parsePatch(text), firmware, DEFAULT_RIG);

  it('accepts the examples', () => {
    for (const name of ['chord-follower', 'slider-sequencer', 'four-attenuverters'])
      expect(check(example(name)), name).toEqual([]);
  });

  it('reports controllers in the wrong order', () => {
    expect(check('[p2b8]\n[lfo]\nsine = O1')).toMatchObject([{ line: 1, severity: 'error' }]);
  });

  it('reports controls on controllers that are not declared', () => {
    expect(check('[p10]\n[lfo]\nhz = P2.1\nsine = O1')).toMatchObject([
      { line: 3, message: 'P2.1 is used, but controller 2 is not declared at the top.' },
    ]);
  });

  it('reports circuits that need other hardware', () => {
    expect(check('[midiin]\ngate = O1')).toMatchObject([{ line: 1, severity: 'error' }]);
  });

  it('warns about outputs that are written twice', () => {
    expect(check('[lfo]\nsine = O1\n[lfo]\nsine = O1')).toMatchObject([
      { line: 4, severity: 'warning' },
    ]);
  });
});

describe('composing patches', () => {
  it('puts title, labels and controllers above the circuits', () => {
    const labels = [{ register: 'O1', short: 'LFO', text: 'Slow sine' }];
    const patch = composePatch('Slow\nwave', labels, DEFAULT_RIG, '# Wave\n[lfo]\n    sine = O1');
    expect(patch).toBe(
      '# Slow wave\n#\n#  O1: [LFO] Slow sine\n\n[p10]\n[p10]\n[p2b8]\n[p2b8]\n[p8s8]\n\n# Wave\n[lfo]\n    sine = O1\n',
    );
    expect(parsePatch(patch).labels).toEqual(labels);
  });

  it('is stable when a complete patch is composed again', () => {
    for (const name of ['chord-follower', 'slider-sequencer', 'four-attenuverters']) {
      const text = example(name);
      const { title, labels } = parsePatch(text);
      expect(composePatch(title, labels, DEFAULT_RIG, text)).toBe(text);
    }
  });

  it('drops the old header when only the body is needed', () => {
    expect(patchBody('# Title\n# O1: out\n[lfo]\nsine = O1')).toBe('[lfo]\nsine = O1');
    expect(patchBody(emptyPatch(DEFAULT_RIG))).toBe('');
  });

  it('offers new circuits with their usual parameters as comments', () => {
    expect(circuitTemplate('copy', firmware.circuit('copy')!)).toBe(
      '[copy]\n    # input =\n    # output =\n',
    );
  });
});
