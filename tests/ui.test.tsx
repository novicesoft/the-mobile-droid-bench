import { CompletionContext } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { parsePatch } from '../src/core/patch';
import { suggestSource } from '../src/sim/suggest';
import { Markdown } from '../src/ui/Markdown';
import { circuitAt, complete } from '../src/ui/editor';
import { example, firmware } from './helpers';

const html = (text: string) => renderToStaticMarkup(<Markdown text={text} />);

describe('Markdown', () => {
  it('shows headings, lists, code and emphasis', () => {
    expect(html('# Title\nText with `code` and **bold `x`**.')).toContain(
      '<h3>Title</h3><p>Text with <code>code</code> and <strong>bold <code>x</code></strong>.</p>',
    );
    expect(html('Try:\n- one\n  more\n- two')).toContain(
      '<p>Try:</p><ul><li>one more</li><li>two</li></ul>',
    );
    expect(html('```ini\n[lfo]\n    hz = 1 * 2\n```')).toContain(
      '<pre>[lfo]\n    hz = 1 * 2</pre>',
    );
  });

  it('shows tables with and without a separator line', () => {
    const table = '<th>a</th><th>b</th></tr></thead><tbody><tr><td>1</td><td>2</td>';
    expect(html('| a | b |\n|---|---|\n| 1 | 2 |')).toContain(table);
    expect(html('a | b\n1 | 2')).toContain(table);
  });

  it('never produces HTML from the text', () => {
    expect(html('<img src=x onerror=alert(1)>')).not.toContain('<img');
  });

  it('can show every page of the manual', () => {
    for (const name of firmware.names) expect(html(firmware.reference(name)!)).toContain('<h3>');
  });
});

describe('completion', () => {
  const at = (text: string) => {
    const position = text.indexOf('|');
    const state = EditorState.create({ doc: text.replace('|', '') });
    const result = complete(firmware)(new CompletionContext(state, position, false));
    return result?.options.map((o) => o.label) ?? [];
  };

  it('offers circuits, parameters and cables where they belong', () => {
    expect(at('[lf|')).toContain('[lfo]');
    expect(at('[lf|')).not.toContain('[motorfader]');
    expect(at('[lfo]\n  h|')).toContain('hz');
    expect(at('[lfo]\n  h|')).not.toContain('pitch1');
    expect(at('[lfo]\n sine = _WAVE\n[copy]\n input = _|')).toEqual(['_WAVE']);
    expect(at('# just a comm|')).toEqual([]);
  });

  it('knows the circuit of a line', () => {
    const doc = EditorState.create({ doc: '# Title\n[lfo] # wave\n  hz = 1' }).doc;
    expect(circuitAt(doc, 3)).toBe('lfo');
    expect(circuitAt(doc, 1)).toBeUndefined();
  });
});

describe('suggested sources', () => {
  const suggest = (text: string, register: string) =>
    suggestSource(register, parsePatch(text), firmware).kind;

  it('plugs in a keyboard for pitch and a clock for clocks', () => {
    expect(suggest(example('chord-follower'), 'I1')).toBe('note');
    expect(suggest('[sequencer]\nclock = I2\npitchoutput = O1', 'I2')).toBe('clock');
  });

  it('leaves inputs empty if the patch has its own default', () => {
    expect(suggest(example('slider-sequencer'), 'I1')).toBe('off');
    expect(suggest(example('four-attenuverters'), 'I1')).toBe('off');
  });
});
