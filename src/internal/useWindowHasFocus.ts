'use client';

import {useEffect, useRef, useState} from 'react';

function getWindowHasFocus(): boolean {
  return (
    typeof document === 'undefined' || (document.hasFocus() && !document.hidden)
  );
}

/**
 * Reports whether the window was focused, and its tab visible, before the
 * current browser event. Focus inside an embedded iframe counts as focused.
 * Regaining focus is deferred by one frame so the pointer press that activates
 * an unfocused window still observes `false`.
 */
export function useWindowHasFocus(): boolean {
  const [hasFocus, setHasFocus] = useState(getWindowHasFocus);
  const focusFrameRef = useRef<number | null>(null);

  useEffect(() => {
    const cancelFocusFrame = () => {
      if (focusFrameRef.current != null) {
        cancelAnimationFrame(focusFrameRef.current);
        focusFrameRef.current = null;
      }
    };
    const handleChange = () => {
      cancelFocusFrame();
      // Read the document rather than trust the event: the window also blurs
      // when focus moves into an iframe, while the document keeps focus.
      if (!getWindowHasFocus()) {
        setHasFocus(false);
        return;
      }
      // Browsers may report window focus before the pointerdown that activated
      // it. Wait a frame so that activation press still sees `false`.
      focusFrameRef.current = requestAnimationFrame(() => {
        setHasFocus(true);
        focusFrameRef.current = null;
      });
    };

    window.addEventListener('blur', handleChange);
    window.addEventListener('focus', handleChange);
    document.addEventListener('visibilitychange', handleChange);
    return () => {
      window.removeEventListener('blur', handleChange);
      window.removeEventListener('focus', handleChange);
      document.removeEventListener('visibilitychange', handleChange);
      cancelFocusFrame();
    };
  }, []);

  return hasFocus;
}
