/** Chooses the test signal for one input jack. */

import { useState } from 'react';
import { defaultSource, noteName, type Source, type SourceKind } from '../sim/sources';
import type { Simulation } from './simulation';
import { usePress } from './usePress';

const KINDS: Record<SourceKind, string> = {
  off: 'Nothing plugged in',
  note: 'Keyboard',
  clock: 'Clock',
  gate: 'Gate button',
  lfo: 'Slow wave',
  voltage: 'Fixed voltage',
};
const GATE_KINDS: SourceKind[] = ['off', 'clock', 'gate'];
const BLACK_KEYS = [1, 3, 6, 8, 10];

export function SourcePicker({
  register,
  simulation,
}: {
  register: string;
  simulation: Simulation;
}) {
  const [source, setSource] = useState<Source>(
    () => simulation.player.sources.get(register) ?? { kind: 'off' },
  );
  const change = (next: Source) => {
    setSource(next);
    simulation.player.setSource(register, next);
  };
  const kinds = register.startsWith('G') ? GATE_KINDS : (Object.keys(KINDS) as SourceKind[]);

  return (
    <div className="source">
      <select
        aria-label={`Signal for ${register}`}
        value={source.kind}
        onChange={(event) => change(defaultSource(event.target.value as SourceKind))}
      >
        {kinds.map((kind) => (
          <option key={kind} value={kind}>
            {KINDS[kind]}
          </option>
        ))}
      </select>
      <SourceSettings register={register} source={source} onChange={change} />
    </div>
  );
}

function SourceSettings({
  register,
  source,
  onChange,
}: {
  register: string;
  source: Source;
  onChange: (source: Source) => void;
}) {
  const range = (
    name: string,
    unit: string,
    value: number,
    [min, max, step]: [number, number, number],
    set: (value: number) => Source,
  ) => (
    <label className="range">
      <input
        type="range"
        aria-label={`${name} for ${register}`}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(set(Number(event.target.value)))}
      />
      <output>
        {step < 1 ? value.toFixed(step < 0.1 ? 2 : 1) : value} {unit}
      </output>
    </label>
  );

  switch (source.kind) {
    case 'off':
      return null;
    case 'voltage':
      return range('Voltage', 'V', source.volts, [-10, 10, 0.05], (volts) => ({
        ...source,
        volts,
      }));
    case 'clock':
      return range('Tempo', 'BPM', source.bpm, [30, 240, 1], (bpm) => ({ ...source, bpm }));
    case 'lfo':
      return (
        <>
          {range('Speed', 'Hz', source.hz, [0.05, 10, 0.05], (hz) => ({ ...source, hz }))}
          {range('Height', 'V', source.volts, [0.5, 10, 0.5], (volts) => ({ ...source, volts }))}
        </>
      );
    case 'gate':
      return <GateButton high={source.high} onChange={(high) => onChange({ ...source, high })} />;
    case 'note':
      return (
        <Keyboard
          semitone={source.semitone}
          onChange={(semitone) => onChange({ ...source, semitone })}
        />
      );
  }
}

function GateButton({ high, onChange }: { high: boolean; onChange: (high: boolean) => void }) {
  return (
    <button className="gate" aria-pressed={high} {...usePress(onChange)}>
      Hold for 5 V
    </button>
  );
}

function Keyboard({
  semitone,
  onChange,
}: {
  semitone: number;
  onChange: (semitone: number) => void;
}) {
  const octave = Math.floor(semitone / 12);
  const shift = (by: number) => onChange(semitone + by * 12);
  return (
    <div className="keyboard">
      <div className="keys">
        {Array.from({ length: 12 }, (_, key) => (
          <button
            key={key}
            className={BLACK_KEYS.includes(key) ? 'black' : 'white'}
            aria-label={noteName(octave + key / 12)}
            aria-pressed={octave * 12 + key === semitone}
            onPointerDown={() => onChange(octave * 12 + key)}
            onClick={() => onChange(octave * 12 + key)}
          />
        ))}
      </div>
      <div className="octave">
        <button aria-label="One octave down" disabled={octave <= -2} onClick={() => shift(-1)}>
          −
        </button>
        <output>
          {noteName(semitone / 12)}
          <small>{(semitone / 12).toFixed(2)} V</small>
        </output>
        <button aria-label="One octave up" disabled={octave >= 5} onClick={() => shift(1)}>
          +
        </button>
      </div>
    </div>
  );
}
