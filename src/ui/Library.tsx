import { useState } from 'react';
import { composePatch } from '../core/compose';
import { parsePatch } from '../core/patch';
import type { Rig } from '../core/rig';
import { emptyPatch } from '../core/template';
import { EXAMPLES } from '../examples';
import { Dialog } from './Dialog';
import { addPatch, deletePatch, update, useStore } from './store';

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Declares the user's own controllers in an example. */
export function forRig(text: string, rig: Rig): string {
  const { title, labels } = parsePatch(text);
  return composePatch(title, labels, rig, text);
}

export const titleOf = (text: string): string => parsePatch(text).title || 'Untitled patch';

export function Library({ onClose, onOpen }: { onClose: () => void; onOpen: () => void }) {
  const patches = useStore((s) => s.patches);
  const currentId = useStore((s) => s.currentId);
  const rig = useStore((s) => s.rig);
  const [deleting, setDeleting] = useState('');
  const add = (text: string) => {
    addPatch(text);
    onOpen();
  };

  return (
    <Dialog title="Patches" onClose={onClose}>
      <div className="sheet-actions">
        <button onClick={() => add(emptyPatch(rig))}>New patch</button>
        <label className="button">
          Import a file
          <input
            type="file"
            // Phones hide .ini files when the filter names file types, so every file is allowed.
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (file) add(await file.text());
            }}
          />
        </label>
      </div>
      <h3>On this device</h3>
      <ul className="choices">
        {[...patches]
          .sort((a, b) => b.changed - a.changed)
          .map(({ id, text, changed }) => (
            <li key={id}>
              <button
                aria-current={id === currentId}
                onClick={() => {
                  update({ currentId: id });
                  onOpen();
                }}
              >
                <span>{titleOf(text)}</span>
                <small>{DATE.format(changed)}</small>
              </button>
              <button
                className={deleting === id ? 'danger' : 'quiet'}
                aria-label={`Delete ${titleOf(text)}`}
                onClick={() => (deleting === id ? deletePatch(id) : setDeleting(id))}
              >
                {deleting === id ? 'Really delete' : 'Delete'}
              </button>
            </li>
          ))}
      </ul>
      <h3>Examples</h3>
      <ul className="choices">
        {EXAMPLES.map(({ title, text, patch }) => (
          <li key={title}>
            <button onClick={() => add(forRig(patch, rig))}>
              <span>{title}</span>
              <small>{text}</small>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
