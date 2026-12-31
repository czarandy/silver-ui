'use client';

import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

const KEYBOARD_STEP = 10;
const KEYBOARD_LARGE_STEP = 50;

/**
 * One drag or key press. Deltas are pixels from where the handle started;
 * the session clamps them to its own limits.
 */
export interface ResizeSession {
  /**
   * Called when the browser takes the pointer away mid-drag.
   */
  cancel: () => void;
  /**
   * Called once with the final delta, on release or on a key press.
   */
  commit: (delta: number) => void;
  /**
   * Delta that the End key commits.
   */
  maxDelta: number;
  /**
   * Delta that the Home key commits.
   */
  minDelta: number;
  /**
   * Called with each intermediate delta while the pointer moves.
   */
  resize: (delta: number) => void;
}

interface UseResizeHandleOptions {
  /**
   * Axis the handle moves along.
   */
  axis: 'x' | 'y';
  /**
   * Measures the current layout and starts a session, or returns `null` when
   * there is nothing to resize.
   */
  onResizeStart: (handle: HTMLElement) => ResizeSession | null;
}

function getDirection(handle: HTMLElement, axis: 'x' | 'y'): number {
  return axis === 'x' && getComputedStyle(handle).direction === 'rtl' ? -1 : 1;
}

/**
 * Pointer and keyboard behavior for a `role="separator"` resize handle, per
 * the ARIA window splitter pattern.
 */
export default function useResizeHandle({
  axis,
  onResizeStart,
}: UseResizeHandleOptions): {
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
} {
  const stopDragRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopDragRef.current?.(), []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      stopDragRef.current?.();

      const handle = event.currentTarget;
      const session = onResizeStart(handle);
      if (session == null) {
        return;
      }

      const {pointerId} = event;
      const direction = getDirection(handle, axis);
      const getPosition = (pointer: {clientX: number; clientY: number}) =>
        axis === 'x' ? pointer.clientX : pointer.clientY;
      const start = getPosition(event);
      const getDelta = (pointer: PointerEvent) =>
        (getPosition(pointer) - start) * direction;

      const handleMove = (pointer: PointerEvent) => {
        if (pointer.pointerId === pointerId) {
          session.resize(getDelta(pointer));
        }
      };
      const stopDrag = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleCancel);
        stopDragRef.current = null;
      };
      const handleUp = (pointer: PointerEvent) => {
        if (pointer.pointerId === pointerId) {
          stopDrag();
          session.commit(getDelta(pointer));
        }
      };
      const handleCancel = (pointer: PointerEvent) => {
        if (pointer.pointerId === pointerId) {
          stopDrag();
          session.cancel();
        }
      };

      // Capture keeps the events coming while the pointer is over an iframe,
      // and keeps the handle's resize cursor. jsdom does not implement it.
      if (typeof handle.setPointerCapture === 'function') {
        handle.setPointerCapture(pointerId);
      }
      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleCancel);
      stopDragRef.current = stopDrag;
    },
    [axis, onResizeStart],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const decreaseKey = axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
      const increaseKey = axis === 'x' ? 'ArrowRight' : 'ArrowDown';
      if (![decreaseKey, increaseKey, 'Home', 'End'].includes(event.key)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();

      const handle = event.currentTarget;
      const session = onResizeStart(handle);
      if (session == null) {
        return;
      }
      if (event.key === 'Home') {
        session.commit(session.minDelta);
      } else if (event.key === 'End') {
        session.commit(session.maxDelta);
      } else {
        const step = event.shiftKey ? KEYBOARD_LARGE_STEP : KEYBOARD_STEP;
        const sign = event.key === decreaseKey ? -1 : 1;
        session.commit(step * sign * getDirection(handle, axis));
      }
    },
    [axis, onResizeStart],
  );

  return {onKeyDown, onPointerDown};
}
