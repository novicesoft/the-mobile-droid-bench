import { useDeferredValue, useMemo, useState } from 'react';
import { checkPatch } from '../core/check';
import type { Firmware } from '../core/firmware';
import { parsePatch } from '../core/patch';
import type { DroidEngine } from '../sim/engine';
import { Describe } from './Describe';
import { Library, titleOf } from './Library';
import { PatchPane } from './PatchPane';
import { SaveDialog } from './SaveDialog';
import { Settings } from './Settings';
import { Simulate } from './Simulate';
import { currentPatch, useStore } from './store';

const VIEWS = { describe: 'Describe', patch: 'Patch', simulate: 'Simulate' } as const;
type View = keyof typeof VIEWS;

export interface AppProps {
  firmware: Firmware;
  /** Runs the simulation that the user sees. */
  stage: DroidEngine;
  /** Checks patches and serves the assistant, without disturbing the stage. */
  workshop: DroidEngine;
}

export function App({ firmware, stage, workshop }: AppProps) {
  const patch = useStore(currentPatch);
  const rig = useStore((s) => s.rig);
  const [view, setView] = useState<View>('describe');
  /** Tablets show the simulation next to one of the other two views. */
  const [side, setSide] = useState<View>('describe');
  const [dialog, setDialog] = useState<'library' | 'save' | 'settings'>();
  const close = () => setDialog(undefined);

  // Checking and simulating may lag behind while somebody is typing.
  const settled = useDeferredValue(patch);
  const { text } = settled;
  const check = useMemo(
    () => checkPatch(text, firmware, rig, (t) => workshop.load(t)),
    [text, firmware, rig, workshop],
  );
  // A patch without circuits is a fresh start, not a mistake.
  const hasErrors = !check.ok && parsePatch(text).circuits.length > 0;
  const bench = useMemo(() => ({ firmware, engine: workshop }), [firmware, workshop]);

  const show = (next: View) => {
    setView(next);
    if (next !== 'simulate') setSide(next);
  };

  return (
    <div className="app" data-view={view} data-side={side}>
      <header className="bar">
        <button className="title" onClick={() => setDialog('library')}>
          <small>Patches</small>
          <span>{titleOf(patch.text)}</span>
        </button>
        <div className="actions">
          <button className="quiet" onClick={() => setDialog('settings')}>
            Settings
          </button>
          <button className="primary" onClick={() => setDialog('save')}>
            Save
          </button>
        </div>
      </header>
      <nav className="tabs" aria-label="Views">
        {Object.entries(VIEWS).map(([name, label]) => (
          <button
            key={name}
            data-tab={name}
            aria-current={name === view ? 'page' : undefined}
            onClick={() => show(name as View)}
          >
            {label}
            {name === 'patch' && hasErrors && <span className="badge" aria-label="has problems" />}
          </button>
        ))}
      </nav>
      <main>
        <Describe bench={bench} onOpen={show} />
        <PatchPane key={patch.id} patch={patch} check={check} firmware={firmware} rig={rig} />
        <Simulate
          key={`simulate-${settled.id}`}
          text={text}
          check={check}
          firmware={firmware}
          engine={stage}
          rig={rig}
          onShowProblems={() => show('patch')}
        />
      </main>
      {dialog === 'library' && (
        <Library
          onClose={close}
          onOpen={() => {
            close();
            if (view === 'describe') show('patch');
          }}
        />
      )}
      {dialog === 'save' && <SaveDialog text={patch.text} check={check} onClose={close} />}
      {dialog === 'settings' && <Settings firmware={firmware.version} onClose={close} />}
    </div>
  );
}
