'use client';

import {useEffect, useState} from 'react';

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
  const hold = (): void => {
    if (!isPressed) {
      return;
    }
    setHeld({value});
    document.addEventListener(
      'mouseup',
      // The click follows mouseup, before any timer.
      () => setTimeout(() => setHeld(null)),
      {capture: true, once: true},
    );
  };
  return [held == null ? value : held.value, hold];
}
