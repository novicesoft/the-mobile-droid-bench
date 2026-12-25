import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

interface Range {
  value: number;
  max: number;
  /** Change per arrow key. */
  step: number;
  onChange: (value: number) => void;
}

/** Props that make an element a slider for mouse, touch, keyboard and screen readers. */
export function useDrag(
  { value, max, step, onChange }: Range,
  /** Turns a pointer movement into a new value. */
  move: (event: PointerEvent<HTMLElement>, start: { y: number; value: number }) => number,
) {
  const start = useRef({ y: 0, value: 0 });
  const change = (next: number) => onChange(Math.min(max, Math.max(0, next)));

  return {
    role: 'slider',
    tabIndex: 0,
    'aria-valuemin': 0,
    'aria-valuemax': max,
    'aria-valuenow': Math.round(value * 1000) / 1000,
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = { y: event.clientY, value };
      change(move(event, start.current));
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId))
        change(move(event, start.current));
    },
    onKeyDown: (event: KeyboardEvent) => {
      const next = {
        ArrowUp: value + step,
        ArrowRight: value + step,
        ArrowDown: value - step,
        ArrowLeft: value - step,
        PageUp: value + max / 10,
        PageDown: value - max / 10,
        Home: 0,
        End: max,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      change(next);
    },
  } as const;
}
