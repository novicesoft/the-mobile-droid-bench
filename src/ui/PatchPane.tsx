import { redo, undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { useEffect, useRef, useState } from 'react';
import type { CheckResult } from '../core/check';
import { composePatch } from '../core/compose';
import type { Firmware } from '../core/firmware';
import { parsePatch } from '../core/patch';
import type { Rig } from '../core/rig';
import { circuitTemplate } from '../core/template';
import { CircuitBrowser } from './CircuitBrowser';
import { createState, editorExtensions, showProblems } from './editor';
import { editPatch, type SavedPatch } from './store';

export function PatchPane({
  patch,
  check,
  firmware,
  rig,
}: {
  patch: SavedPatch;
  check: CheckResult;
  firmware: Firmware;
  rig: Rig;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(undefined);
  const [circuit, setCircuit] = useState<string>();
  /** Undefined while closed, an empty string for the list, otherwise the name of a circuit. */
  const [browsing, setBrowsing] = useState<string>();

  // The pane is mounted anew for every patch, so the first text is all it needs.
  const [initial] = useState(patch.text);
  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: createState(initial, editorExtensions(firmware, editPatch, setCircuit)),
    });
    view.current = editor;
    // Titles and labels can fill the whole screen of a phone, so start at the first circuit.
    const first = parsePatch(initial).circuits[0]?.line ?? 1;
    editor.dispatch({
      effects: EditorView.scrollIntoView(editor.state.doc.line(Math.max(1, first - 1)).from, {
        y: 'start',
      }),
    });
    return () => editor.destroy();
  }, [firmware, initial]);

  useEffect(() => {
    const editor = view.current;
    // The check can lag behind while typing.
    if (editor && editor.state.doc.toString() === patch.text) showProblems(editor, check.problems);
  }, [check, patch.text]);

  const goTo = (number: number) => {
    const editor = view.current!;
    const line = editor.state.doc.line(Math.min(Math.max(number, 1), editor.state.doc.lines));
    editor.dispatch({
      selection: { anchor: line.to },
      effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
    });
    editor.focus();
  };

  const replaceAll = (text: string) => {
    const editor = view.current!;
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: text } });
  };

  const insert = (name: string) => {
    const editor = view.current!;
    const { doc } = editor.state;
    const text = doc.toString();
    const end = text.trimEnd().length;
    const block = `\n\n${circuitTemplate(name, firmware.circuit(name)!)}`;
    editor.dispatch({
      changes: { from: end, to: doc.length, insert: block },
      selection: { anchor: end + 2 + name.length + 2 },
      scrollIntoView: true,
    });
    setBrowsing(undefined);
    editor.focus();
  };

  const controllers = parsePatch(patch.text).controllers.map((c) => c.name);
  const wrongControllers = controllers.join() !== rig.controllers.join();
  const errors = check.problems.filter((p) => p.severity === 'error');

  return (
    <section className="pane patch" aria-label="Patch">
      <div className="toolbar">
        <button onClick={() => setBrowsing('')}>Add circuit</button>
        {circuit && firmware.circuit(circuit) && (
          <button onClick={() => setBrowsing(circuit)}>About {circuit}</button>
        )}
        <span className="spacer" />
        <button className="quiet" onClick={() => undo(view.current!)}>
          Undo
        </button>
        <button className="quiet" onClick={() => redo(view.current!)}>
          Redo
        </button>
      </div>
      <div className="editor" ref={host} />
      <div className="problems" role="status">
        {check.problems.length === 0 ? (
          <p className="ready">
            Ready for the module. Uses{' '}
            {Math.max(1, Math.round((100 * check.ramUsed) / check.ramTotal))} % of its memory.
          </p>
        ) : (
          <details open={errors.length > 0}>
            <summary>
              {errors.length
                ? `${errors.length} ${errors.length === 1 ? 'problem' : 'problems'} to fix`
                : 'Ready for the module, with notes'}
            </summary>
            <ul>
              {check.problems.map((problem, i) => (
                <li key={i}>
                  <button className={problem.severity} onClick={() => goTo(problem.line)}>
                    <span className="register">Line {problem.line}</span> {problem.message}
                  </button>
                </li>
              ))}
            </ul>
            {wrongControllers && (
              <button
                onClick={() => {
                  const { title, labels } = parsePatch(patch.text);
                  replaceAll(composePatch(title || 'Patch', labels, rig, patch.text));
                }}
              >
                Declare my controllers
              </button>
            )}
          </details>
        )}
      </div>
      {browsing !== undefined && (
        <CircuitBrowser
          firmware={firmware}
          initial={browsing}
          onAdd={insert}
          onClose={() => setBrowsing(undefined)}
        />
      )}
    </section>
  );
}
