import { useEffect, useRef } from 'react';
import { toVolts } from '../sim/jacks';
import { noteName } from '../sim/sources';
import type { Simulation } from './simulation';

/** Voltage ranges that a trace can switch to. The smallest one that fits is used. */
const RANGES = [
  [0, 1],
  [0, 5],
  [0, 10],
  [-1, 1],
  [-5, 5],
  [-10, 10],
] as const;
const READOUT_MS = 120;

export function Scope({
  signal,
  kind,
  simulation,
}: {
  signal: string;
  kind: 'cv' | 'gate';
  simulation: Simulation;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const readout = useRef<HTMLOutputElement>(null);
  const scale = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext('2d')!;
    const { player } = simulation;
    const style = getComputedStyle(element);
    const color = style.color;
    const grid = style.getPropertyValue('--line');
    let width = 0;
    let height = 0;
    let shown = 0;

    const draw = () => {
      if (!width) return;
      const index = player.signals.indexOf(signal);
      const perColumn = Math.max(1, Math.ceil(player.historyFrames / width));
      const columns: [number, number][] = [];
      let low = 0;
      let high = 0;
      // Columns start at fixed points in time, so that the trace moves without flickering.
      const newest = player.frames - 1;
      const offset = newest - (newest % perColumn);
      for (let x = 0; index >= 0 && x < width; x++) {
        const from = offset - x * perColumn;
        if (from < 0) break;
        let min = Infinity;
        let max = -Infinity;
        for (let i = 0; i < perColumn && from + i <= newest; i++) {
          const volts = toVolts(signal, player.past(index, newest - from - i));
          min = Math.min(min, volts);
          max = Math.max(max, volts);
        }
        columns.push([min, max]);
        low = Math.min(low, min);
        high = Math.max(high, max);
      }

      const [bottom, top] =
        RANGES.find(([a, b]) => low >= a - 0.005 && high <= b + 0.005) ?? RANGES.at(-1)!;
      const y = (volts: number) => 3 + (1 - (volts - bottom) / (top - bottom)) * (height - 6);
      const ratio = element.width / width;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.fillStyle = grid;
      context.fillRect(0, y(0) - 0.5, width, 1);
      context.fillStyle = color;
      let previous = columns[0];
      columns.forEach(([min, max], x) => {
        // Connect neighbouring columns, so that jumps show as vertical lines.
        const from = Math.min(min, previous![1]);
        const to = Math.max(max, previous![0]);
        context.fillRect(width - 1 - x, y(to) - 1, 1.2, y(from) - y(to) + 2);
        previous = [min, max];
      });

      const now = performance.now();
      if (now - shown < READOUT_MS && player.frames > 0) return;
      shown = now;
      const volts = toVolts(signal, simulation.value(signal));
      readout.current!.textContent =
        kind === 'gate'
          ? volts > 0
            ? 'on'
            : 'off'
          : `${volts.toFixed(2)} V  ${noteName(volts).padEnd(3)}`;
      scale.current!.textContent = bottom < 0 ? `±${top} V` : `${top} V`;
    };

    const observer = new ResizeObserver(() => {
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = Math.round(width * devicePixelRatio);
      element.height = Math.round(height * devicePixelRatio);
      draw();
    });
    observer.observe(element);
    const detach = simulation.onDraw(draw);
    return () => {
      observer.disconnect();
      detach();
    };
  }, [signal, kind, simulation]);

  return (
    <div className="scope">
      <canvas ref={canvas} aria-hidden="true" />
      <span className="scale" ref={scale} />
      <output ref={readout} aria-label={`${signal} value`} />
    </div>
  );
}
