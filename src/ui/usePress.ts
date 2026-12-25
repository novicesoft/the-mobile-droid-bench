import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';

/** Short taps are extended, so that the patch cannot miss them between two screen frames. */
const SHORTEST_PRESS_MS = 60;

/** Props for a button that is on while it is held, with touch, mouse or keyboard. */
export function usePress(onChange: (pressed: boolean) => void) {
  const pressedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const press = () => {
    clearTimeout(timer.current);
    pressedAt.current = performance.now();
    onChange(true);
  };
  const release = () => {
    const held = performance.now() - pressedAt.current;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(false), Math.max(0, SHORTEST_PRESS_MS - held));
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      press();
    },
    onPointerUp: release,
    onPointerCancel: release,
    onKeyDown: (event: KeyboardEvent) => {
      if (!event.repeat && (event.key === ' ' || event.key === 'Enter')) press();
    },
    onKeyUp: release,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  };
}
