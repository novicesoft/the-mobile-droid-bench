/** The pots, sliders, switches and buttons of the virtual controllers. */

import { useEffect, useRef, useState } from 'react';
import type { Simulation } from './simulation';
import { useDrag } from './useDrag';
import { usePress } from './usePress';

const DRAG_PIXELS = 180;
const SWEEP = 270;
/** Has to match the height of the fader cap in the style sheet. */
const CAP_PIXELS = 24;

export interface ControlProps {
  register: string;
  label: string;
  simulation: Simulation;
}

function useControl({ register, simulation }: ControlProps) {
  const [value, setValue] = useState(() => simulation.player.controls.get(register) ?? 0);
  const change = (next: number) => {
    setValue(next);
    simulation.player.setControl(register, next);
  };
  return [value, change] as const;
}

export function Knob(props: ControlProps) {
  const [value, onChange] = useControl(props);
  const drag = useDrag(
    { value, max: 1, step: 0.01, onChange },
    (event, start) => start.value + (start.y - event.clientY) / DRAG_PIXELS,
  );
  const angle = -SWEEP / 2 + value * SWEEP;
  const arc = 2 * Math.PI * 21 * (SWEEP / 360);
  return (
    <div className="knob" aria-label={`${props.register} ${props.label}`} {...drag}>
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <g transform={`rotate(${90 + (360 - SWEEP) / 2} 26 26)`} fill="none" strokeWidth="3">
          <circle className="track" cx="26" cy="26" r="21" strokeDasharray={`${arc} 999`} />
          <circle className="fill" cx="26" cy="26" r="21" strokeDasharray={`${arc * value} 999`} />
        </g>
        <circle className="cap" cx="26" cy="26" r="15" />
        <line
          className="pointer"
          x1="26"
          y1="13"
          x2="26"
          y2="22"
          transform={`rotate(${angle} 26 26)`}
        />
      </svg>
      <output>{value.toFixed(2)}</output>
    </div>
  );
}

export function Fader({ led, ...props }: ControlProps & { led: string | undefined }) {
  const [value, onChange] = useControl(props);
  const drag = useDrag({ value, max: 1, step: 0.01, onChange }, (event) => {
    const { top, height } = event.currentTarget.firstElementChild!.getBoundingClientRect();
    return 1 - (event.clientY - top - CAP_PIXELS / 2) / (height - CAP_PIXELS);
  });
  return (
    <div className="fader" aria-label={`${props.register} ${props.label}`} {...drag}>
      <div className="slot">
        <div className="cap" style={{ bottom: `calc(${value} * (100% - ${CAP_PIXELS}px))` }}>
          {led && <Led register={led} simulation={props.simulation} />}
        </div>
      </div>
      <output>{value.toFixed(2)}</output>
    </div>
  );
}

const POSITIONS = ['down', 'centre', 'up'];

export function Switch(props: ControlProps) {
  const [value, onChange] = useControl(props);
  const drag = useDrag({ value, max: 2, step: 1, onChange }, (event) => {
    const { top, height } = event.currentTarget.getBoundingClientRect();
    return 2 - Math.floor(((event.clientY - top) / height) * 3);
  });
  return (
    <div
      className="switch"
      aria-label={`${props.register} ${props.label}`}
      aria-valuetext={POSITIONS[value]}
      data-position={value}
      {...drag}
    >
      <span className="lever" />
    </div>
  );
}

export function PushButton({ led, ...props }: ControlProps & { led: string | undefined }) {
  const [value, onChange] = useControl(props);
  const press = usePress((pressed) => onChange(pressed ? 1 : 0));
  return (
    <button
      className="push"
      aria-label={`${props.register} ${props.label}`}
      aria-pressed={value > 0}
      {...press}
    >
      {led && <Led register={led} simulation={props.simulation} />}
    </button>
  );
}

export function Led({ register, simulation }: { register: string; simulation: Simulation }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      simulation.onDraw(() => {
        const brightness = Math.min(1, Math.abs(simulation.value(register)));
        ref.current?.style.setProperty('--light', brightness.toFixed(2));
      }),
    [register, simulation],
  );
  return <span className="led" ref={ref} />;
}
