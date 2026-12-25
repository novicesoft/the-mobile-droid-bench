import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CheckResult } from '../core/check';
import type { Firmware } from '../core/firmware';
import { parsePatch, registerUses } from '../core/patch';
import { MODULES, parseRegister, type Rig } from '../core/rig';
import type { DroidEngine } from '../sim/engine';
import { suggestSource } from '../sim/suggest';
import { Fader, Knob, Led, PushButton, Switch } from './Controls';
import { Scope } from './Scope';
import { SourcePicker } from './SourcePicker';
import { Simulation } from './simulation';

const RELOAD_DELAY_MS = 300;

const byNumber = (a: string, b: string) => {
  const [x, y] = [parseRegister(a)!, parseRegister(b)!];
  return x.unit - y.unit || x.number - y.number;
};

/** Sorts the registers of a patch into what you turn, what you plug in and what comes out. */
function readPanel(text: string, firmware: Firmware) {
  const patch = parsePatch(text);
  const uses = registerUses(patch, firmware);
  const pick = (types: string, written: boolean) =>
    uses
      .filter((u) => types.includes(u.register[0]!) && u.writes.length > 0 === written)
      .map((u) => u.register)
      .sort(byNumber);
  const cables = new Set(
    text.match(/(?<![A-Za-z0-9])_[A-Za-z0-9_]+/g)?.map((c) => c.toUpperCase()),
  );
  return {
    text,
    patch,
    labels: new Map(patch.labels.map((l) => [l.register, l])),
    inputs: [...pick('I', false), ...pick('G', false)],
    controls: pick('PBS', false),
    leds: pick('L', true),
    outputs: [...pick('O', true), ...pick('G', true)],
    cables: [...cables].sort(),
  };
}

type Panel = ReturnType<typeof readPanel>;

const start = (simulation: Simulation, { text, outputs, leds, cables, controls }: Panel) =>
  simulation.load(text, [...outputs, ...leds, ...cables], controls);

export function Simulate({
  text,
  check,
  firmware,
  engine,
  rig,
  onShowProblems,
}: {
  text: string;
  check: CheckResult;
  firmware: Firmware;
  engine: DroidEngine;
  rig: Rig;
  onShowProblems: () => void;
}) {
  const [simulation] = useState(() => new Simulation(engine));
  const [panel, setPanel] = useState<Panel>();
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [heard, setHeard] = useState<string[]>([]);
  const [gate, setGate] = useState('');
  const [showCables, setShowCables] = useState(false);
  const root = useRef<HTMLElement>(null);

  const labelOf = (register: string) => {
    const label = panel?.labels.get(register);
    return { short: label?.short ?? '', text: label?.text ?? '' };
  };

  // The panel shows the patch that is loaded, not the one that is still being typed.
  useEffect(() => {
    if (!check.ok) return;
    const load = () => {
      const next = readPanel(text, firmware);
      for (const input of next.inputs)
        if (!simulation.player.sources.has(input))
          simulation.player.sources.set(input, suggestSource(input, next.patch, firmware));
      start(simulation, next);
      setPanel(next);
    };
    const timer = setTimeout(load, simulation.player.frames ? RELOAD_DELAY_MS : 0);
    return () => clearTimeout(timer);
  }, [text, check.ok, simulation, firmware]);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry!.isIntersecting));
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  const running = !!panel && !paused && (visible || heard.length > 0);
  useEffect(() => {
    if (!running) return;
    simulation.start();
    return () => simulation.stop();
  }, [running, simulation]);
  useEffect(() => () => simulation.speaker.clear(), [simulation]);

  const gates = panel?.outputs.filter((name) => name.startsWith('G')) ?? [];
  const listen = (signal: string) => {
    if (heard.includes(signal)) {
      simulation.speaker.remove(signal);
      setHeard(heard.filter((s) => s !== signal));
      return;
    }
    if (!heard.length) chooseGate(gates[0] ?? '');
    simulation.speaker.add(signal);
    setHeard([...heard, signal]);
  };
  const chooseGate = (name: string) => {
    simulation.speaker.setGate(name);
    setGate(name);
  };

  const errors = check.problems.filter((p) => p.severity === 'error').length;
  let content: ReactNode;
  if (!parsePatch(text).circuits.length) {
    content = (
      <div className="empty">
        <h2>Nothing to simulate yet</h2>
        <p>Describe a patch or open an example, and its knobs, jacks and signals appear here.</p>
      </div>
    );
  } else if (!check.ok) {
    content = (
      <div className="empty">
        <h2>The patch cannot start</h2>
        <p>
          {errors === 1
            ? 'One problem has to be fixed first.'
            : `${errors} problems have to be fixed first.`}
        </p>
        <button onClick={onShowProblems}>
          Show {errors === 1 ? 'the problem' : 'the problems'}
        </button>
      </div>
    );
  } else if (!panel) {
    content = null;
  } else {
    content = (
      <>
        <div className="transport">
          <button onClick={() => setPaused(!paused)}>{paused ? 'Run' : 'Pause'}</button>
          <button onClick={() => start(simulation, panel)}>Restart</button>
        </div>
        <Section title="Outputs">
          {panel.outputs.length === 0 && (
            <p className="hint">This patch does not write to an output jack.</p>
          )}
          {heard.length > 0 && gates.length > 0 && (
            <label className="field inline">
              Sound plays
              <select value={gate} onChange={(event) => chooseGate(event.target.value)}>
                <option value="">all the time</option>
                {gates.map((name) => (
                  <option key={name} value={name}>
                    while {name} is on
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="traces">
            {panel.outputs.map((name) => {
              const isGate = name.startsWith('G');
              return (
                <div className="jack output" key={name}>
                  <JackName register={name} short={labelOf(name).short} text="">
                    {!isGate && (
                      <button
                        className="listen"
                        aria-label={`Listen to ${name}`}
                        aria-pressed={heard.includes(name)}
                        onClick={() => listen(name)}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 9v6h4l5 4V5L8 9z" />
                          <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />
                        </svg>
                      </button>
                    )}
                  </JackName>
                  <Scope signal={name} kind={isGate ? 'gate' : 'cv'} simulation={simulation} />
                  <p className="hint">{labelOf(name).text}</p>
                </div>
              );
            })}
          </div>
        </Section>
        {panel.inputs.length > 0 && (
          <Section title="Inputs">
            {panel.inputs.map((name) => (
              <div className="jack input" key={name}>
                <JackName register={name} {...labelOf(name)} />
                <SourcePicker register={name} simulation={simulation} />
              </div>
            ))}
          </Section>
        )}
        <Controllers panel={panel} rig={rig} labelOf={labelOf} simulation={simulation} />
        {panel.cables.length > 0 && (
          <details open={showCables} onToggle={(event) => setShowCables(event.currentTarget.open)}>
            <summary>Internal cables ({panel.cables.length})</summary>
            {showCables && (
              <div className="traces">
                {panel.cables.map((name) => (
                  <div className="jack" key={name}>
                    <JackName register={name} short="" text="" />
                    <Scope signal={name} kind="cv" simulation={simulation} />
                  </div>
                ))}
              </div>
            )}
          </details>
        )}
      </>
    );
  }
  return (
    <section className="pane simulate" aria-label="Simulate" ref={root}>
      {content}
    </section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="group">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function JackName({
  register,
  short,
  text,
  children,
}: {
  register: string;
  short: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="jack-name">
      <span className="register">{register}</span>
      <span className="label">
        {short && <strong>{short}</strong>}
        {text && <span>{text}</span>}
      </span>
      {children}
    </div>
  );
}

function Controllers({
  panel,
  rig,
  labelOf,
  simulation,
}: {
  panel: Panel;
  rig: Rig;
  labelOf: (register: string) => { short: string; text: string };
  simulation: Simulation;
}) {
  return rig.controllers.map((kind, index) => {
    const unit = index + 1;
    const own = (registers: string[]) => registers.filter((r) => parseRegister(r)!.unit === unit);
    // Pots come first, as on the real modules.
    const controls = own(panel.controls).sort(
      (a, b) => 'PBS'.indexOf(a[0]!) - 'PBS'.indexOf(b[0]!),
    );
    const leds = own(panel.leds);
    if (!controls.length && !leds.length) return null;

    // A slider, its switch and its LED belong to one channel, a button and its LED as well.
    const channels = new Map<string, string[]>();
    for (const register of [...controls, ...leds]) {
      const { type, number } = parseRegister(register)!;
      const key = kind === 'p2b8' && type === 'P' ? `P${number}` : String(number);
      channels.set(key, [...(channels.get(key) ?? []), register]);
    }
    return (
      <Section key={unit} title={`${MODULES[kind].name} (controller ${unit})`}>
        <div className={`controls ${kind}`}>
          {[...channels].map(([key, registers]) => {
            const find = (type: string) => registers.find((r) => r.startsWith(type));
            const led = find('L');
            const holder = find(kind === 'p8s8' ? 'P' : 'B');
            return (
              <div className="channel" key={key}>
                {registers.map((register) => {
                  const { short, text } = labelOf(register);
                  const props = { register, label: short || text, simulation };
                  if (register === led && holder) return null;
                  const Control = { P: kind === 'p8s8' ? Fader : Knob, B: PushButton, S: Switch }[
                    register[0]!
                  ];
                  return (
                    <div className="control" key={register} title={text}>
                      {Control ? (
                        <Control {...props} led={register === holder ? led : undefined} />
                      ) : (
                        <Led register={register} simulation={simulation} />
                      )}
                      <span className="caption">{short || register}</span>
                      {short && <span className="register">{register}</span>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </Section>
    );
  });
}
