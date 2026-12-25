import type { ModelSettings } from '../assistant/client';
import { MODULES, type ModuleKind, type Rig } from '../core/rig';
import { Dialog } from './Dialog';
import { update, useStore } from './store';

const SOURCE = 'https://github.com/novicesoft/the-mobile-droid-bench';
const MAX_CONTROLLERS = 16;
const MAX_G8 = 4;

export function Settings({ firmware, onClose }: { firmware: string; onClose: () => void }) {
  const model = useStore((s) => s.model);
  const rig = useStore((s) => s.rig);
  const otherModules = useStore((s) => s.otherModules);
  const setModel = (change: Partial<ModelSettings>) => update({ model: { ...model, ...change } });
  const setRig = (change: Partial<Rig>) => update({ rig: { ...rig, ...change } });
  const { controllers } = rig;

  const move = (index: number) => {
    const next = [...controllers];
    next.splice(index - 1, 2, next[index]!, next[index - 1]!);
    setRig({ controllers: next });
  };

  return (
    <Dialog title="Settings" onClose={onClose}>
      <h3>Your DROID</h3>
      <p className="hint">
        List the controllers in the order in which they are connected, starting at the MASTER.
      </p>
      <ol className="rig">
        {controllers.map((kind, index) => (
          <li key={index}>
            <select
              aria-label={`Controller ${index + 1}`}
              value={kind}
              onChange={(event) =>
                setRig({
                  controllers: controllers.with(index, event.target.value as ModuleKind),
                })
              }
            >
              {Object.entries(MODULES).map(([value, { name }]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
            <button
              className="quiet"
              aria-label={`Move controller ${index + 1} up`}
              disabled={index === 0}
              onClick={() => move(index)}
            >
              Up
            </button>
            <button
              className="quiet"
              aria-label={`Remove controller ${index + 1}`}
              onClick={() => setRig({ controllers: controllers.toSpliced(index, 1) })}
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
      <button
        disabled={controllers.length >= MAX_CONTROLLERS}
        onClick={() => setRig({ controllers: [...controllers, 'p10'] })}
      >
        Add controller
      </button>
      <label className="field">
        G8 gate expanders
        <select value={rig.g8} onChange={(event) => setRig({ g8: Number(event.target.value) })}>
          {Array.from({ length: MAX_G8 + 1 }, (_, n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label className="field">
        Other modules in your rack
        <textarea
          rows={3}
          placeholder="For example: Noise Engineering Lapsus Os, a VCO, two VCAs"
          value={otherModules}
          onChange={(event) => update({ otherModules: event.target.value })}
        />
        <small>The assistant uses this to suggest connections.</small>
      </label>

      <h3>Assistant</h3>
      <label className="field">
        API key
        <input
          type="password"
          autoComplete="off"
          value={model.apiKey}
          onChange={(event) => setModel({ apiKey: event.target.value.trim() })}
        />
        <small>Stored only in this browser. Empty the field to remove it.</small>
      </label>
      <label className="field">
        Effort
        <select
          value={model.effort}
          onChange={(event) => setModel({ effort: event.target.value as ModelSettings['effort'] })}
        >
          <option value="low">Low, faster and cheaper</option>
          <option value="high">High, better patches</option>
        </select>
      </label>
      <details>
        <summary>Use another provider</summary>
        <p className="hint">
          Works with services that follow the OpenAI chat format and allow browsers.
        </p>
        <label className="field">
          Address
          <input
            type="url"
            value={model.baseUrl}
            onChange={(event) => setModel({ baseUrl: event.target.value.trim() })}
          />
        </label>
        <label className="field">
          Model
          <input
            autoCapitalize="off"
            autoCorrect="off"
            value={model.model}
            onChange={(event) => setModel({ model: event.target.value.trim() })}
          />
        </label>
      </details>

      <h3>About</h3>
      <p className="hint">
        Free software under the AGPL-3.0. The{' '}
        <a href={SOURCE} target="_blank" rel="noreferrer">
          source code
        </a>{' '}
        also lists the projects it builds on: the simulation engine of voidbot and the circuit data
        of the DROID Forge ({firmware}). This is an independent project and not affiliated with Der
        Mann mit der Maschine.
      </p>
    </Dialog>
  );
}
