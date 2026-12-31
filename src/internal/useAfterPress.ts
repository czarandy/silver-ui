'use client';

import {useEffect} from 'react';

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

function afterPress(callback: () => void): void {
  if (!isPressed) {
    callback();
    return;
  }
  document.addEventListener(
    'mouseup',
    // The click follows mouseup, before any timer.
    () => setTimeout(callback),
    {capture: true, once: true},
  );
}

/**
 * Returns a function that runs a callback once the current mouse press or tap
 * has clicked, or right away when there is none. Use it for layout changes on
 * blur: pressing a button blurs the field first, and if the button moves before
 * the press ends, it never receives the click.
 */
export function useAfterPress(): (callback: () => void) => void {
  useEffect(trackPresses, []);
  return afterPress;
}
