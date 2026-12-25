/** CodeMirror set up for DROID patches. */

import {
  autocompletion,
  closeBrackets,
  completionKeymap,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { EditorState, type Extension, type Text } from '@codemirror/state';
import { EditorView, drawSelection, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { Problem } from '../core/check';
import type { Firmware, Jack } from '../core/firmware';
import { UNAVAILABLE } from '../core/rig';

const language = StreamLanguage.define<{ value: boolean }>({
  startState: () => ({ value: false }),
  token(stream, state) {
    if (stream.sol()) state.value = false;
    if (stream.eatSpace()) return null;
    if (stream.match(/^#.*/)) return 'comment';
    if (stream.match(/^\[[^\]]*\]?/)) return 'heading';
    if (stream.eat('=')) {
      state.value = true;
      return 'operator';
    }
    if (!state.value) {
      if (!stream.match(/^[^\s=#]+/)) stream.next();
      return 'propertyName';
    }
    if (stream.match(/^"[^"]*"?/)) return 'string';
    if (stream.match(/^_[A-Za-z0-9_]+/)) return 'variableName';
    if (stream.match(/^[A-Za-z][1-9]\d*(\.[1-9]\d*)?/)) return 'atom';
    if (stream.match(/^\d*\.?\d+(V|%)?/i)) return 'number';
    stream.next();
    return 'operator';
  },
  languageData: { commentTokens: { line: '#' } },
});

const colors = HighlightStyle.define([
  { tag: tags.comment, color: 'var(--muted)' },
  { tag: tags.heading, color: 'var(--brass)' },
  { tag: tags.propertyName, color: 'var(--text)' },
  { tag: tags.operator, color: 'var(--muted)' },
  { tag: tags.variableName, color: 'var(--cable)' },
  { tag: tags.atom, color: 'var(--led)' },
  { tag: tags.number, color: 'var(--number)' },
  { tag: tags.string, color: 'var(--number)' },
]);

/** The circuit that a line belongs to. */
export function circuitAt(doc: Text, line: number): string | undefined {
  for (let n = line; n > 0; n--) {
    const header = /^\s*\[\s*(\w+)\s*\]/.exec(doc.line(n).text);
    if (header) return header[1]!.toLowerCase();
  }
  return undefined;
}

export function complete(firmware: Firmware) {
  const circuits = firmware.names
    .filter((name) => !UNAVAILABLE.has(name))
    .map((name) => ({
      label: `[${name}]`,
      detail: firmware.circuit(name)!.title,
      type: 'class',
    }));

  return (context: CompletionContext): CompletionResult | null => {
    const line = context.state.doc.lineAt(context.pos);
    const before = line.text.slice(0, context.pos - line.from);
    if (/^\s*#/.test(before)) return null;

    const header = /^\s*(\[\w*)$/.exec(before);
    if (header) {
      const rest = /^\w*\]?/.exec(line.text.slice(before.length))![0];
      return {
        from: context.pos - header[1]!.length,
        to: context.pos + rest.length,
        options: circuits,
      };
    }

    const cable = context.matchBefore(/_[A-Za-z0-9_]*/);
    if (cable && before.includes('=')) {
      const names = new Set(context.state.doc.toString().match(/(?<![A-Za-z0-9])_[A-Za-z0-9_]+/g));
      names.delete(cable.text);
      return {
        from: cable.from,
        options: [...names].map((label) => ({ label, type: 'variable' })),
      };
    }

    const word = /^\s*(\w*)$/.exec(before);
    const circuit = firmware.circuit(circuitAt(context.state.doc, line.number) ?? '');
    if (!word || !circuit || (!word[1] && !context.explicit)) return null;
    const option = (direction: string) => (jack: Jack) => ({
      label: jack.count ? `${jack.name}${jack.start ?? 1}` : jack.name,
      apply: jack.count ? jack.name : `${jack.name} = `,
      detail: jack.count ? `${direction}, ${jack.count} of them` : direction,
      info: jack.text.replace(/`/g, ''),
      type: 'property',
    });
    return {
      from: context.pos - word[1]!.length,
      options: [...circuit.inputs.map(option('input')), ...circuit.outputs.map(option('output'))],
    };
  };
}

export function editorExtensions(
  firmware: Firmware,
  onChange: (text: string) => void,
  onCursor: (circuit: string | undefined) => void,
): Extension[] {
  return [
    lineNumbers(),
    lintGutter(),
    history(),
    drawSelection(),
    closeBrackets(),
    highlightSelectionMatches(),
    language,
    syntaxHighlighting(colors),
    autocompletion({ override: [complete(firmware)], icons: false }),
    keymap.of([...completionKeymap, ...historyKeymap, ...searchKeymap, ...defaultKeymap]),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({
      'aria-label': 'Patch text',
      autocapitalize: 'off',
      autocorrect: 'off',
      spellcheck: 'false',
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) onChange(update.state.doc.toString());
      if (update.docChanged || update.selectionSet) {
        const { state } = update;
        onCursor(circuitAt(state.doc, state.doc.lineAt(state.selection.main.head).number));
      }
    }),
  ];
}

export const createState = (text: string, extensions: Extension[]): EditorState =>
  EditorState.create({ doc: text, extensions });

export function showProblems(view: EditorView, problems: Problem[]): void {
  const { doc } = view.state;
  const diagnostics = problems.map((problem): Diagnostic => {
    const line = doc.line(Math.min(Math.max(problem.line, 1), doc.lines));
    const indent = /^\s*/.exec(line.text)![0].length;
    return {
      from: line.from + indent,
      to: line.to,
      severity: problem.severity,
      message: problem.message,
    };
  });
  view.dispatch(setDiagnostics(view.state, diagnostics));
}
