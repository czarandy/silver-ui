'use client';

import {useCallback, useEffect, useState} from 'react';
import useLatest from 'internal/useLatest';

let isPressed = false;
let isListening = false;

function trackPresses(): void {
  if (isListening) {
    return;
  }
  isListening = true;
  // Mouse events rather than pointer events: a tap also sends them, and sends
  // them around the blur that it causes.
  document.addEventListener('mousedown', () => (isPressed = true), true);
  document.addEventListener('mouseup', () => (isPressed = false), true);
  // A press that starts a drag ends without a mouseup.
  document.addEventListener('dragend', () => (isPressed = false), true);
}

function onPressEnd(callback: () => void): void {
  const controller = new AbortController();
  const handleEnd = (): void => {
    controller.abort();
    // The click follows mouseup, before any timer.
    setTimeout(callback);
  };
  const options = {capture: true, signal: controller.signal};
  document.addEventListener('mouseup', handleEnd, options);
  document.addEventListener('dragend', handleEnd, options);
}

/**
 * Returns the value to show, and a function that keeps showing the current one
 * until the mouse press or tap in progress, if any, has clicked. Use it for
 * layout changes on blur: pressing a button blurs the field first, and if the
 * button moves before the press ends, it never receives the click.
 */
export function useHoldDuringPress<T>(value: T): [T, () => void] {
  useEffect(trackPresses, []);
  const [held, setHeld] = useState<{value: T} | null>(null);
  const valueRef = useLatest(value);
  const hold = useCallback((): void => {
    if (!isPressed) {
      return;
    }
    const current = valueRef.current;
    setHeld(previous => previous ?? {value: current});
    onPressEnd(() => setHeld(null));
  }, [valueRef]);
  return [held == null ? value : held.value, hold];
}
